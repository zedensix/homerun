package deploy

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/zedensix/homerun/internal/dockerapi"
)

const (
	rolloutPoll         = 2 * time.Second
	rolloutSettle       = 5 * time.Second
	rolloutMaxWait      = 5 * time.Minute
	swarmUpdateMaxWait  = 10 * time.Minute
	swarmUpdateMonitorN = 15_000_000_000
)

// Sample is a container's health as the rollout judges it.
type Sample struct {
	ExitCode     *int
	Health       string
	HealthOutput string
	OOMKilled    bool
	RestartCount int
	State        string
}

// SampleFromInspect reads a Sample off a container inspect, or a "missing"
// sample when info is nil (the container is gone).
func SampleFromInspect(info *dockerapi.ContainerInspect) Sample {
	if info == nil {
		return Sample{Health: "none", State: "missing"}
	}
	status := info.State.Status
	if status == "" {
		status = "exited"
	}
	switch status {
	case "running", "restarting", "exited", "created":
	default:
		status = "exited"
	}
	health, output := "none", ""
	if info.State.Health != nil {
		switch info.State.Health.Status {
		case "starting", "healthy", "unhealthy":
			health = info.State.Health.Status
		}
		if logs := info.State.Health.Log; len(logs) > 0 {
			output = strings.TrimSpace(logs[len(logs)-1].Output)
		}
	}
	exitCode := info.State.ExitCode
	return Sample{ExitCode: &exitCode, Health: health, HealthOutput: output, OOMKilled: info.State.OOMKilled, RestartCount: info.RestartCount, State: status}
}

// AwaitFirstHealthcheck polls sample every poll until the container's own
// healthcheck has reported once, it stops running, or maxWait passes. Traefik
// leaves a container out of its routers while Docker still says "starting",
// so the route check waits here first instead of spending its window on a
// router that can't exist yet.
func AwaitFirstHealthcheck(ctx context.Context, sample func(context.Context) (Sample, error), poll, maxWait time.Duration) {
	deadline := time.Now().Add(maxWait)
	for {
		current, err := sample(ctx)
		if err != nil || current.Health != "starting" || current.State != "running" || !time.Now().Add(poll).Before(deadline) {
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(poll):
		}
	}
}

// Verdict is a rollout judgement: State is "pending", "ready", "completed" or
// "failed", with a human Reason for the latter.
type Verdict struct {
	Reason string
	State  string
}

// ReadinessVerdict judges a new workload's sample after elapsed: ready once
// healthy (or running for settle without a healthcheck), failed once it
// disappears, exits, restarts, turns unhealthy or outlives maxWait, pending
// otherwise.
func ReadinessVerdict(s Sample, elapsed, settle, maxWait time.Duration) Verdict {
	switch {
	case s.State == "missing":
		return Verdict{State: "failed", Reason: "The new container disappeared."}
	case s.State == "exited":
		if s.ExitCode == nil {
			return Verdict{State: "failed", Reason: "The new container exited with an unknown code."}
		}
		if hint := ExitCodeHint(*s.ExitCode, s.OOMKilled); hint != "" {
			return Verdict{State: "failed", Reason: fmt.Sprintf("The new container exited with code %d: %s.", *s.ExitCode, hint)}
		}
		return Verdict{State: "failed", Reason: fmt.Sprintf("The new container exited with code %d.", *s.ExitCode)}
	case s.State == "restarting" || s.RestartCount > 0:
		return Verdict{State: "failed", Reason: "The new container keeps restarting."}
	case s.Health == "unhealthy":
		if s.HealthOutput != "" {
			return Verdict{State: "failed", Reason: "The new container's healthcheck failed: " + s.HealthOutput}
		}
		return Verdict{State: "failed", Reason: "The new container's healthcheck failed."}
	case s.Health == "healthy":
		return Verdict{State: "ready"}
	case s.Health == "none" && s.State == "running" && elapsed >= settle:
		return Verdict{State: "ready"}
	case elapsed >= maxWait:
		return Verdict{State: "failed", Reason: fmt.Sprintf("The new container wasn't ready after %ds.", int(maxWait.Seconds()))}
	}
	return Verdict{State: "pending"}
}

// RolloutPlan is whether a deploy can run the new container alongside the
// running previous one (blue-green) or must stop it first, with why not.
type RolloutPlan struct {
	BlueGreen bool
	Reason    string
}

// RolloutStrategy runs the new container alongside the running previous one,
// unless host networking, a published host port or, on a service Traefik
// doesn't route to, a writable volume forces a recreate. A routed service
// shares its volume for the seconds both copies run rather than 404ing until
// the new one is up.
func RolloutStrategy(hasRunningPrevious, hostNetwork, publishesPorts, routed bool, volumes []Volume) RolloutPlan {
	switch {
	case !hasRunningPrevious:
		return RolloutPlan{}
	case hostNetwork:
		return RolloutPlan{Reason: "Host networking can't run two copies side by side, so the previous container stops first."}
	case publishesPorts:
		return RolloutPlan{Reason: "A published host port can't be bound by two copies at once, so the previous container stops first."}
	case !routed && anyWritable(volumes):
		return RolloutPlan{Reason: "A writable volume can't safely be shared by two copies, so the previous container stops first."}
	}
	return RolloutPlan{BlueGreen: true}
}

// anyWritable reports whether any volume in volumes is not read-only.
func anyWritable(volumes []Volume) bool {
	for _, volume := range volumes {
		if !volume.ReadOnly {
			return true
		}
	}
	return false
}

// SwarmUpdateOrder is start-first unless an unrouted service has a writable
// volume. A service Traefik routes to always starts first, since stopping its
// only task drops the router and every request 404s until the new one runs;
// the old and new task share the volume for the few seconds they overlap.
func SwarmUpdateOrder(volumes []Volume, routed bool) string {
	if !routed && anyWritable(volumes) {
		return "stop-first"
	}
	return "start-first"
}

// SwarmFailureAction is what swarm does when an update's new tasks fail:
// roll back when at least one current task is actually running, since that
// version still works; otherwise pause with the new tasks in place, because
// rolling back to tasks that are already failing would throw away the very
// deploy meant to fix them.
func SwarmFailureAction(current []dockerapi.SwarmTask) string {
	for _, task := range current {
		if task.DesiredState == "running" && task.Status.State == "running" {
			return "rollback"
		}
	}
	return "pause"
}

// LastTaskError is the error the most recently updated task that has one
// reported (a crash, a failed healthcheck), or "" when none did.
func LastTaskError(tasks []dockerapi.SwarmTask) string {
	task, ok := LatestFailedTask(tasks)
	if !ok {
		return ""
	}
	return task.Status.Err
}

// SwarmUpdateOutcome reads a swarm service's update status: State is
// "pending", "completed" or "failed".
func SwarmUpdateOutcome(service *dockerapi.SwarmService, previousStartedAt string) Verdict {
	status := service.UpdateStatus
	if status == nil || status.State == "" || status.StartedAt == previousStartedAt {
		return Verdict{State: "pending"}
	}
	switch status.State {
	case "completed":
		return Verdict{State: "completed"}
	case "paused":
		reason := "The new swarm tasks didn't become healthy; the previous ones weren't running either, so swarm left the new ones in place"
		if status.Message != "" {
			return Verdict{State: "failed", Reason: reason + ": " + status.Message}
		}
		return Verdict{State: "failed", Reason: reason + "."}
	case "rollback_started", "rollback_paused", "rollback_completed":
		reason := "The new swarm tasks didn't become healthy, so swarm kept the previous ones"
		if status.Message != "" {
			return Verdict{State: "failed", Reason: reason + ": " + status.Message}
		}
		return Verdict{State: "failed", Reason: reason + "."}
	}
	return Verdict{State: "pending"}
}

// SwarmStartedWithoutUpdate reports whether every replica of service runs on
// a task created since the update began while swarm recorded no update for
// it, which is what swarm does when the service had no task to update, like
// one a node migration scaled to zero.
func SwarmStartedWithoutUpdate(service *dockerapi.SwarmService, previousStartedAt string, tasks []dockerapi.SwarmTask, since time.Time) bool {
	if service.UpdateStatus != nil && service.UpdateStatus.StartedAt != previousStartedAt {
		return false
	}
	var replicas uint64 = 1
	if replicated := service.Spec.Mode.Replicated; replicated != nil && replicated.Replicas != nil {
		replicas = *replicated.Replicas
	}
	if replicas == 0 {
		return false
	}
	var running uint64
	for _, task := range tasks {
		at, err := time.Parse(time.RFC3339Nano, task.CreatedAt)
		if err == nil && !at.Before(since) && task.DesiredState == "running" && task.Status.State == "running" {
			running++
		}
	}
	return running >= replicas
}

// ReadyLine is the deploy log line for a new container that became ready.
func ReadyLine(check Readiness, seconds int) string {
	if check.Kind == "none" && check.Reason == "not-routed" {
		return fmt.Sprintf("New container kept running for %ds, removing the previous one.", seconds)
	}
	if check.Kind == "none" {
		return fmt.Sprintf("New container kept running for %ds, removing the previous one (Traefik was already sending it traffic).", seconds)
	}
	return fmt.Sprintf("New container passed its readiness check after %ds: Traefik now routes to it, removing the previous one.", seconds)
}

// RetryStopFirst reports whether a failed start-first rollout should be tried
// again stopping the old copy first: only when the overlap itself may be what
// failed, a routed service sharing a writable volume, as an app holding an
// exclusive lock on its data directory exits when a second copy starts.
func RetryStopFirst(routed bool, volumes []Volume) bool {
	return routed && anyWritable(volumes)
}

// Routed reports whether a container or swarm service spec carries Traefik
// routing labels.
func Routed(spec map[string]any) bool {
	labels, _ := spec["Labels"].(map[string]any)
	enabled, _ := labels["traefik.enable"].(string)
	return enabled == "true"
}
