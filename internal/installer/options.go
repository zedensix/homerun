package installer

import (
	"fmt"
	"strconv"
	"strings"
)

// InstallMode is what an install sets up: just the worker in agent mode, or the full stack.
type InstallMode string

// DockerFlavour is which daemon the stack runs on.
type DockerFlavour string

const (
	// ModeAgent installs just the Homerun worker in agent mode, for a host that only receives
	// migrated or placed workloads.
	ModeAgent InstallMode = "agent"
	// ModeFull also brings up the main app, Traefik and Postgres via a generated
	// docker compose file.
	ModeFull InstallMode = "full"

	// FlavourRootful is the system daemon, set up as a swarm manager.
	FlavourRootful DockerFlavour = "rootful"
	// FlavourRootless is a per-user daemon, standalone only, since rootless
	// Docker can't create overlay networks.
	FlavourRootless DockerFlavour = "rootless"
)

// Options is the installer's resolved configuration for one run.
type Options struct {
	// AdvertiseAddress is what `docker swarm init` advertises to other nodes
	// (rootful --mode=full), detected from the default route when unset.
	AdvertiseAddress string
	// AgentPort is the agent-mode worker's HTTP port.
	AgentPort int
	// DashboardPort, HTTPPort and HTTPSPort are the host ports --mode=full
	// publishes the dashboard and Traefik's two entrypoints on, 0 leaving
	// whatever .env already has (the compose file defaults to 3000, 80 and 443).
	DashboardPort int
	HTTPPort      int
	HTTPSPort     int
	// Docker is which daemon --mode=full runs the stack on, empty meaning the
	// default (see DockerFlavourOf).
	Docker DockerFlavour
	// Domain is the domain or IP this instance will be reached at (--mode=full):
	// it becomes the app's baseDomain and its ORIGIN. Prompted for, or detected
	// from this host's own address, when not given: it must never end up as
	// localhost, see fullstack.go.
	Domain string
	// DryRun prints every command instead of running it: the only way this
	// installer's logic gets exercised in review/CI without root or a
	// disposable VM.
	DryRun bool
	// Image is an app image to run instead of the release's
	// docker.io/zedensix/homerun:<version>, e.g. a locally loaded build.
	Image string
	// MigrateToRootful moves an existing rootless --mode=full install onto the
	// system daemon in swarm mode, see migrate.go.
	MigrateToRootful bool
	// Mode is which of the two installs to perform.
	Mode InstallMode
	// MoveTo is the ssh destination (root@<host>) an existing rootful
	// --mode=full install is moved to, see move.go.
	MoveTo string
	// Gradual makes --move-to join the new server to this swarm instead of
	// moving everything at once, see gradual.go.
	Gradual bool
	// Promote makes --move-to hand the swarm and Homerun itself over to a new
	// server --gradual joined earlier.
	Promote bool
	// SyncOnly makes --move-to mirror the data while Homerun keeps running,
	// and stop there.
	SyncOnly bool
	// RootlessUser is the rootless-Docker system user to create, or reuse if it
	// already exists.
	RootlessUser string
	// Version is which release to install from, "latest" or a tag like "v1.2.3".
	Version string
	// Yes skips the "here's what I'm about to do, continue?" prompt, required
	// for a non-interactive curl | sh install.
	Yes bool
}

// defaultOptions is the starting point every run parses its flags over.
func defaultOptions() Options {
	return Options{
		AgentPort:    7420,
		Mode:         ModeAgent,
		RootlessUser: "homerun",
		Version:      "latest",
	}
}

// DockerFlavourOf is the daemon an install actually uses: the agent always gets
// its own rootless one, --mode=full defaults to the system daemon.
func DockerFlavourOf(opts Options) DockerFlavour {
	if opts.Mode == ModeAgent {
		return FlavourRootless
	}
	if opts.Docker == "" {
		return FlavourRootful
	}
	return opts.Docker
}

// ParseArgs parses installer flags over the defaults.
//
// The second return value is a request to print help and exit 0; the error is
// an unknown argument or an unparseable value.
func ParseArgs(argv []string) (Options, bool, error) {
	opts := defaultOptions()
	for _, arg := range argv {
		switch arg {
		case "--help", "-h":
			return opts, true, nil
		case "--docker=rootful":
			opts.Docker = FlavourRootful
			continue
		case "--docker=rootless":
			opts.Docker = FlavourRootless
			continue
		case "--dry-run":
			opts.DryRun = true
			continue
		case "--migrate-to-rootful":
			opts.MigrateToRootful = true
			opts.Mode = ModeFull
			continue
		case "--mode=agent":
			opts.Mode = ModeAgent
			continue
		case "--mode=full":
			opts.Mode = ModeFull
			continue
		case "--gradual":
			opts.Gradual = true
			continue
		case "--promote":
			opts.Promote = true
			continue
		case "--sync-only":
			opts.SyncOnly = true
			continue
		case "--yes", "-y":
			opts.Yes = true
			continue
		}

		switch {
		case strings.HasPrefix(arg, "--advertise-addr="):
			opts.AdvertiseAddress = strings.TrimPrefix(arg, "--advertise-addr=")
		case strings.HasPrefix(arg, "--port="):
			if err := parsePort(arg, &opts.AgentPort); err != nil {
				return opts, false, err
			}
		case strings.HasPrefix(arg, "--dashboard-port="):
			if err := parsePort(arg, &opts.DashboardPort); err != nil {
				return opts, false, err
			}
		case strings.HasPrefix(arg, "--http-port="):
			if err := parsePort(arg, &opts.HTTPPort); err != nil {
				return opts, false, err
			}
		case strings.HasPrefix(arg, "--https-port="):
			if err := parsePort(arg, &opts.HTTPSPort); err != nil {
				return opts, false, err
			}
		case strings.HasPrefix(arg, "--domain="):
			opts.Domain = strings.TrimPrefix(arg, "--domain=")
		case strings.HasPrefix(arg, "--move-to="):
			opts.MoveTo = strings.TrimPrefix(arg, "--move-to=")
			opts.Mode = ModeFull
		case strings.HasPrefix(arg, "--image="):
			opts.Image = strings.TrimPrefix(arg, "--image=")
		case strings.HasPrefix(arg, "--user="):
			opts.RootlessUser = strings.TrimPrefix(arg, "--user=")
		case strings.HasPrefix(arg, "--version="):
			opts.Version = strings.TrimPrefix(arg, "--version=")
		default:
			return opts, false, fmt.Errorf("Unknown argument: %s (see --help)", arg)
		}
	}
	return opts, false, nil
}

// parsePort reads a --flag=<n> argument's number into target.
func parsePort(arg string, target *int) error {
	flag, value, _ := strings.Cut(arg, "=")
	port, err := strconv.Atoi(value)
	if err != nil || port < 1 || port > 65535 {
		return fmt.Errorf("%s= needs a port number, got %q", flag, value)
	}
	*target = port
	return nil
}

// PortEnv is the .env keys the compose file publishes its ports from, only for
// the ports given on the command line, so a re-run without them keeps the
// ports an earlier run or the admin chose.
func PortEnv(opts Options) map[string]string {
	env := map[string]string{}
	for key, port := range map[string]int{
		"HOMERUN_DASHBOARD_PORT": opts.DashboardPort,
		"HOMERUN_HTTP_PORT":      opts.HTTPPort,
		"HOMERUN_HTTPS_PORT":     opts.HTTPSPort,
	} {
		if port != 0 {
			env[key] = strconv.Itoa(port)
		}
	}
	return env
}

// Validate makes the cross-flag checks the per-token parser can't.
//
// It returns an error message, or the empty string when the combination is valid.
func Validate(opts Options) string {
	if opts.Docker != "" && opts.Mode != ModeFull {
		return fmt.Sprintf(
			"--docker=%s only applies to --mode=full : the agent always runs on its own rootless daemon.",
			opts.Docker,
		)
	}
	if opts.MigrateToRootful && opts.Docker == FlavourRootless {
		return "--migrate-to-rootful moves an install onto the system daemon : drop --docker=rootless."
	}
	if opts.MoveTo != "" && (opts.MigrateToRootful || opts.Docker == FlavourRootless) {
		return "--move-to moves a rootful install to another rootful one : drop --migrate-to-rootful and --docker=rootless."
	}
	if (opts.SyncOnly || opts.Gradual || opts.Promote) && opts.MoveTo == "" {
		return "--sync-only, --gradual and --promote only apply to --move-to."
	}
	if btoi(opts.SyncOnly)+btoi(opts.Gradual)+btoi(opts.Promote) > 1 {
		return "Pick one of --sync-only, --gradual and --promote."
	}
	if opts.MoveTo != "" && (opts.DashboardPort != 0 || opts.HTTPPort != 0 || opts.HTTPSPort != 0 || opts.Image != "" || opts.AdvertiseAddress != "") {
		return "--move-to keeps this install's ports, image and version : only --domain=, --user=, --sync-only, --gradual, --promote and --yes apply."
	}
	if (opts.DashboardPort != 0 || opts.HTTPPort != 0 || opts.HTTPSPort != 0) && opts.Mode != ModeFull {
		return "--dashboard-port, --http-port and --https-port only apply to --mode=full."
	}
	if opts.AdvertiseAddress != "" && DockerFlavourOf(opts) != FlavourRootful {
		return "--advertise-addr only applies to a rootful --mode=full install, the only kind that runs a swarm."
	}
	return ""
}

// HelpText is the installer's usage and flag reference.
const HelpText = `
homerun-install : sets up Docker, then the Homerun worker in agent mode or the
full stack, on a fresh Linux server, entirely from prebuilt release binaries
and Docker images, nothing built from source.

Usage:
  homerun-install [options]

Options:
  --version=<tag>     Release to install from : "latest" (default) or a tag
                       like "v1.2.3". Selects the worker/installer/cli
                       binaries fetched from GitHub releases.
  --mode=agent|full   agent = just the Homerun worker in agent mode
                              (default), on a rootless daemon
                      full  = also brings up the main app via docker compose
  --domain=<host>     Domain or IP the instance is reached at (--mode=full).
                      Prompted for, or detected from this host's own address,
                      when omitted. Never defaults to localhost.
  --docker=rootless|rootful
                      Daemon --mode=full runs the stack on (default: rootful).
                      rootful = the system daemon (runs as root), initialised
                                as a swarm manager : the instance starts in
                                swarm mode
                      rootless = a per-user daemon, standalone mode only
  --advertise-addr=<ip>
                      Address the swarm advertises to other nodes (rootful
                      --mode=full). Default: this host's default-route address.
  --migrate-to-rootful
                      Move an existing rootless --mode=full install onto the
                      system daemon in swarm mode : copies every volume, keeps
                      .env and homerun.yaml, redeploys every service. Safe to
                      re-run after a failure.
  --move-to=root@<host>
                      Move this rootful --mode=full install to another
                      server over ssh : mirrors .env, homerun.yaml, every
                      Docker volume and every host path a service
                      bind-mounts while Homerun keeps running, then stops it
                      here, sends only what changed, installs the same
                      version there, redeploys every service and forwards
                      the ports Homerun published here to the new server.
                      Root here needs a key root@<host> accepts. Nothing is
                      deleted here. Pass --domain= when the address changes.
                      Safe to re-run after a failure.
  --sync-only         With --move-to : only mirror the data, Homerun keeps
                      running here. Run it as often as you like, the move
                      itself then only sends the difference.
  --gradual           With --move-to : move services one at a time instead.
                      Copies this instance's settings to the new server and
                      joins it to this swarm as a worker; Homerun keeps
                      running here and the Migration page moves services
                      there, one by one or in batches.
  --promote           With --move-to : once services moved with --gradual,
                      hand the swarm over. Mirrors Homerun's own data, stops
                      Homerun here (services keep running), promotes the new
                      server to swarm manager, demotes this one to a worker,
                      starts Homerun there and forwards this host's ports.
  --dashboard-port=<n>
                      Host port the dashboard is published on (--mode=full,
                      default: 3000)
  --http-port=<n>, --https-port=<n>
                      Host ports Traefik's web/websecure entrypoints are
                      published on (--mode=full, default: 80 and 443). Use
                      e.g. 8080/8443 to install next to another proxy (Dokploy,
                      Coolify) and take over 80/443 later by re-running with
                      --http-port=80 --https-port=443. Let's Encrypt can't
                      issue certificates until 80 is Homerun's.
                      Only written when given : a re-run without them keeps
                      what .env has.
  --image=<ref>       App image to run instead of the release's
                      docker.io/zedensix/homerun:<version>
  --user=<name>       System user owning the install (default: homerun)
  --port=<n>          Agent-mode worker HTTP port (default: 7420)
  --dry-run           Print every command instead of running it
  --yes, -y            Skip the confirmation prompt (needed for curl | sh)
`

// btoi is 1 for true, 0 for false.
func btoi(value bool) int {
	if value {
		return 1
	}
	return 0
}
