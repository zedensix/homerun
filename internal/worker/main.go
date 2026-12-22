// Package worker is the homerun worker: it leases jobs the SvelteKit app has
// prepared (status 'running', stage 'execute') from the shared Postgres job
// table, runs their Go executor, and hands the outcome back for the app to
// finalize. See .agents/notes/worker.md.
package worker

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"os/signal"
	"sort"
	"strings"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/zedensix/homerun/internal/buildinfo"
	"github.com/zedensix/homerun/internal/db"
	"github.com/zedensix/homerun/internal/dockerapi"
	"github.com/zedensix/homerun/internal/httpapi"
	"github.com/zedensix/homerun/internal/janitor"
	"github.com/zedensix/homerun/internal/jobs"
	"github.com/zedensix/homerun/internal/logging"
	"github.com/zedensix/homerun/internal/logship"
	"github.com/zedensix/homerun/internal/secrets"
	"github.com/zedensix/homerun/internal/tracing"
	"github.com/zedensix/homerun/internal/tunnel"
)

const helpText = `
homerun-worker : the Go half of Homerun, in one of two modes.

Next to the app (DATABASE_URL set), it executes the heavy background jobs
(deploys, builds, backups, scans, cron jobs, cleanups) leased from the app's
Postgres job queue, and serves the Docker control API the app calls for
everything that touches Docker: container status, start/stop/restart, logs,
the web terminal, host stats, prunes and swarm.

On a remote build host (no DATABASE_URL), it's agent mode: a token-protected
HTTP surface for git builds, image export and host stats, nothing else.

Usage:
  homerun-worker            Start the worker (reads its config from env vars)
  homerun-worker tunnel     Run the server Newt sites connect to (the app starts it)
  homerun-worker --version  Print the version and exit

Environment:
  DATABASE_URL        The app's Postgres; unset means agent mode
  AUTH_SECRET         The app's auth secret, which job specs are encrypted with
  DOCKER_SOCKET_PATH  The local Docker socket, auto-detected when unset
  WORKER_CONCURRENCY  Jobs executed at once, 3 by default
  WORKER_DOCKER_TIMEOUT        One Docker control call's deadline, 60s by default
  WORKER_DOCKER_STALL_TIMEOUT  How long a Docker stream may go silent, 10m by default
  WORKER_JOB_STALL_TIMEOUT     A job with no progress this long fails, 15m by default
  WORKER_ID           Lease owner name, hostname-pid by default
  WORKER_LOG_LEVEL    debug/info/warn/error, else LOG_LEVEL, info by default
  WORKER_PORT         HTTP port, 7430 by default (7420 in agent mode)
  WORKER_TOKEN        Bearer token callers present. Unset: derived from
                      AUTH_SECRET next to the app, generated and persisted in
                      agent mode
  WORKER_TOKEN_FILE   Where agent mode persists that token,
                      ~/.homerun-worker/token by default
`

// Main runs homerun-worker with the process's own arguments, exiting non-zero on failure.
func Main() {
	if len(os.Args) > 1 {
		switch os.Args[1] {
		case "--version", "-v":
			fmt.Printf("v%s\n", buildinfo.Version)
			return
		case "--help", "-h":
			fmt.Print(helpText)
			return
		case "tunnel":
			log.SetFlags(0)
			if err := tunnel.Run(); err != nil {
				fmt.Fprintf(os.Stderr, "[tunnel] %s\n", err)
				os.Exit(1)
			}
			return
		}
	}
	log.SetFlags(0)
	logging.SetLevelFromEnv()
	if err := run(LoadConfig()); err != nil {
		fmt.Fprintf(os.Stderr, "[homerun-worker] %s\n", err)
		os.Exit(1)
	}
}

// run connects, waits for Postgres, and works until SIGINT/SIGTERM.
func run(config Config) error {
	dockerapi.ControlTimeout = config.DockerTimeout
	dockerapi.StallTimeout = config.DockerStallTimeout
	if config.AgentMode() {
		return runAgent(config)
	}
	box, err := secrets.New(config.AuthSecret)
	if err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	pool, err := db.Connect(ctx, config.DatabaseURL)
	if err != nil {
		return fmt.Errorf("invalid DATABASE_URL: %w", err)
	}
	defer pool.Close()
	if err := waitForDatabase(ctx, pool); err != nil {
		return err
	}
	shutdownTracing := tracing.Setup(pool)
	defer func() {
		flush, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := shutdownTracing(flush); err != nil {
			logging.Warnf(scope, "couldn't flush the last traces: %s", err)
		}
	}()

	token := config.ExplicitToken
	source := "WORKER_TOKEN"
	if token == "" {
		token = httpapi.DeriveToken(config.AuthSecret, httpapi.WorkerControlPurpose)
		source = "derived from AUTH_SECRET"
	}
	docker := dockerapi.New(config.DockerSocketPath)
	sweeper := &janitor.Janitor{Docker: docker}
	stopAPI, err := serveControlAPI(ctx, config, token, docker, sweeper)
	if err != nil {
		return err
	}
	defer stopAPI()
	go sweeper.Run(ctx)
	shipper := &logship.Shipper{Docker: docker, Store: logship.PGStore{Pool: pool}}
	shipperDone := make(chan struct{})
	go func() {
		shipper.Run(ctx)
		close(shipperDone)
	}()
	defer func() { <-shipperDone }()

	logging.Infof(scope, "ready: id=%s concurrency=%d docker=%s version=%s",
		config.ID, config.Concurrency, config.DockerSocketPath, buildinfo.Version)
	logging.Infof(scope, "docker control API on :%d (token %s)", config.Port, source)
	logging.Debugf(scope, "executors registered: %s", strings.Join(executorNames(), ", "))
	logging.Debugf(scope, "poll=1s heartbeat=10s lease-timeout=60s shutdown-grace=60s docker-timeout=%s docker-stall=%s job-stall=%s",
		config.DockerTimeout, config.DockerStallTimeout, config.JobStallTimeout)
	w := &Worker{
		Box:               box,
		Concurrency:       config.Concurrency,
		Executors:         Executors,
		HeartbeatInterval: 10 * time.Second,
		ID:                config.ID,
		PollInterval:      time.Second,
		ShutdownGrace:     60 * time.Second,
		StallTimeout:      config.JobStallTimeout,
		Store:             PGStore{Pool: pool},
	}
	w.NewJob = func(c *ClaimedJob, spec json.RawMessage) jobs.Job {
		return jobs.New(c.ID, c.JobType, c.Attempts, spec, config.DockerSocketPath, pool)
	}
	w.Run(ctx)
	logging.Infof(scope, "stopped")
	return nil
}

// waitForDatabase pings until Postgres answers, so the worker can start
// alongside the database rather than strictly after it.
func waitForDatabase(ctx context.Context, pool *pgxpool.Pool) error {
	logged := false
	for {
		err := pool.Ping(ctx)
		if err == nil {
			return nil
		}
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if !logged {
			logging.Warnf(scope, "waiting for Postgres: %s", err)
			logged = true
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(time.Second):
		}
	}
}

// executorNames lists the job types this worker can execute, for the boot log.
func executorNames() []string {
	names := make([]string, 0, len(Executors))
	for name := range Executors {
		names = append(names, name)
	}
	sort.Strings(names)
	return names
}
