package installer

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"github.com/zedensix/homerun/internal/buildinfo"
	"github.com/zedensix/homerun/internal/release"
)

// MoveParams is everything --move-to needs.
type MoveParams struct {
	// Domain is where the instance is reached once moved, empty to keep .env's
	// HOMERUN_HOST.
	Domain string
	DryRun bool
	Run    Runner
	// SyncOnly replicates volumes and bind paths while everything keeps
	// running, and stops there: a later run without it only sends what changed.
	SyncOnly bool
	// Target is the new server, as ssh takes it (root@203.0.113.7, a Host
	// alias from root's ~/.ssh/config).
	Target   string
	Username string
}

// MoveReport is what the operator still has to deal with by hand.
type MoveReport struct {
	ComposePath string
	// ExternalVolumes keep their data outside Docker (a device option): they
	// were recreated on the new server with the same options, not copied.
	ExternalVolumes []string
	// ForwardedPorts are the ports the old server now passes on to the new
	// one, empty when nothing was published or the forward couldn't start.
	ForwardedPorts []PublishedPort
	Host           string
	// OtherNodes is how many swarm nodes besides this one are left joined to
	// the old manager.
	OtherNodes int
	// SwarmPorts are ports swarm services published through the routing
	// mesh, which the forward can't take over.
	SwarmPorts []string
	SyncOnly   bool
	Target     string
}

// homerunLabels mark every container and swarm service Homerun runs outside
// its own compose stack: deployed services, the core services (mail, tunnel)
// and the infra ones (registry mirror, telemetry collector).
var homerunLabels = []string{"homerun.managed=true", "homerun.core", "homerun.infra"}

// systemPaths are host paths a bind mount can point at that hold no data to
// move: sockets, devices and kernel interfaces.
var systemPaths = []string{"/var/run/", "/run/", "/proc/", "/sys/", "/dev/"}

var unsafeStateName = regexp.MustCompile(`[^A-Za-z0-9.@_-]`)

// RedeployAllSQL asks the app to redeploy every service the next time it boots.
const RedeployAllSQL = "UPDATE instance_settings SET pending_service_redeploy = true"

// sshOptions never prompt (a hung prompt nobody sees is worse than an error),
// trust a host key seen for the first time, and compress the volume streams.
var sshOptions = []string{
	"-o", "BatchMode=yes",
	"-o", "StrictHostKeyChecking=accept-new",
	"-o", "Compression=yes",
	"-o", "ServerAliveInterval=30",
}

// RemoteCommand is the argv that runs command on target over ssh, each
// argument quoted for the remote shell.
func RemoteCommand(target string, command ...string) []string {
	return append(append([]string{"ssh"}, sshOptions...), target, shellJoin(command))
}

// RemoteShell is the argv that runs script, a command line of its own, on
// target's shell over ssh.
func RemoteShell(target, script string) []string {
	return append(append([]string{"ssh"}, sshOptions...), target, script)
}

// shellJoin is command as one sh command line, each argument quoted.
func shellJoin(command []string) string {
	quoted := make([]string, len(command))
	for index, argument := range command {
		quoted[index] = shellQuote(argument)
	}
	return strings.Join(quoted, " ")
}

// sshPrefix is RemoteCommand's ssh invocation as shell text, for a pipeline
// whose remote side is a shell command line of its own.
func sshPrefix(target string) string {
	return strings.Join(append(append([]string{"ssh"}, sshOptions...), shellQuote(target)), " ")
}

// shellQuote single-quotes value for sh.
func shellQuote(value string) string {
	return "'" + strings.ReplaceAll(value, "'", `'\''`) + "'"
}

// rsyncFlags mirror a tree exactly: ownership kept numerically, hard links
// kept, files gone from the source deleted, arguments protected from the
// remote shell, and modification times compared to the nanosecond, so a file
// rewritten in the same second as a live pass is still seen as changed.
var rsyncFlags = []string{"-aHs", "--numeric-ids", "--delete", "--modify-window=-1"}

// EnsureRsyncScript installs rsync with whichever package manager the host
// has, when it's missing.
const EnsureRsyncScript = "command -v rsync >/dev/null 2>&1 && exit 0; " +
	"if command -v apt-get >/dev/null 2>&1; then apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq rsync; " +
	"elif command -v dnf >/dev/null 2>&1; then dnf install -y -q rsync; " +
	"elif command -v yum >/dev/null 2>&1; then yum install -y -q rsync; " +
	"elif command -v apk >/dev/null 2>&1; then apk add --no-cache rsync; " +
	"elif command -v pacman >/dev/null 2>&1; then pacman -Sy --noconfirm rsync; " +
	"elif command -v zypper >/dev/null 2>&1; then zypper -n install rsync; " +
	"else echo 'No package manager found to install rsync with.' >&2; exit 1; fi"

// ForwardContainer is the container left on the old server once the move is
// done, passing every port Homerun published there on to the new server.
const ForwardContainer = "homerun-move-forward"

// rsyncCommand is the rsync invocation as shell text, over the same ssh
// options as every other call to target.
func rsyncCommand() string {
	return "rsync " + strings.Join(rsyncFlags, " ") + " -e " + shellQuote(strings.Join(append([]string{"ssh"}, sshOptions...), " "))
}

// VolumeSyncScript is a bash script mirroring one volume's directory on this
// host into the same volume's directory on target. With live, the copy runs
// while the volume is in use, so files vanishing mid-copy (rsync exit 24)
// count as success: the final pass, once everything is stopped, sends the rest.
func VolumeSyncScript(source, destination, target string, live bool) string {
	return fmt.Sprintf(
		"set -euo pipefail\n%s %s %s%s",
		rsyncCommand(), shellQuote(strings.TrimSuffix(source, "/")+"/"),
		shellQuote(target+":"+strings.TrimSuffix(destination, "/")+"/"), vanishedIsFine(live),
	)
}

// vanishedIsFine is the shell suffix that lets a live copy's rsync exit 24.
func vanishedIsFine(live bool) string {
	if live {
		return " || [ $? -eq 24 ]"
	}
	return ""
}

// PathSyncScript is a bash script mirroring files and directories from this
// host to the same absolute paths on target, live as in VolumeSyncScript.
func PathSyncScript(paths []string, target string, live bool) string {
	quoted := make([]string, len(paths))
	for index, path := range paths {
		quoted[index] = shellQuote(path)
	}
	return fmt.Sprintf(
		"set -euo pipefail\n%s --relative %s %s%s",
		rsyncCommand(), strings.Join(quoted, " "), shellQuote(target+":/"), vanishedIsFine(live),
	)
}

// PublishedPort is one host port a Homerun container listens on.
type PublishedPort struct {
	Port     string `json:"port"`
	Protocol string `json:"protocol"`
}

// PublishedPorts reads `docker inspect` lines of "<host ip>|<host port>|
// <container port>/<protocol>" into the ports worth forwarding: de-duplicated,
// sorted, without the ones bound to loopback only.
func PublishedPorts(lines []string) []PublishedPort {
	ports := []PublishedPort{}
	for _, line := range lines {
		fields := strings.Split(strings.TrimSpace(line), "|")
		if len(fields) != 3 || fields[1] == "" || strings.HasPrefix(fields[0], "127.") || fields[0] == "::1" {
			continue
		}
		protocol := "tcp"
		if _, after, found := strings.Cut(fields[2], "/"); found && after != "" {
			protocol = after
		}
		port := PublishedPort{Port: fields[1], Protocol: protocol}
		if !slices.Contains(ports, port) {
			ports = append(ports, port)
		}
	}
	slices.SortFunc(ports, func(a, b PublishedPort) int {
		if a.Protocol != b.Protocol {
			return strings.Compare(a.Protocol, b.Protocol)
		}
		first, _ := strconv.Atoi(a.Port)
		second, _ := strconv.Atoi(b.Port)
		return first - second
	})
	return ports
}

// ForwardConfig is an nginx configuration passing every port, TCP and UDP
// alike, through to the same port on address, TLS left untouched so the new
// server's certificates answer.
func ForwardConfig(address string, ports []PublishedPort) string {
	upstream := address
	if strings.Contains(address, ":") {
		upstream = "[" + address + "]"
	}
	var config strings.Builder
	config.WriteString("events {}\nstream {\n")
	for _, port := range ports {
		listen := port.Port
		if port.Protocol == "udp" {
			listen += " udp"
		}
		fmt.Fprintf(&config, "  server { listen %s; proxy_pass %s:%s; }\n", listen, upstream, port.Port)
	}
	config.WriteString("}\n")
	return config.String()
}

// ForwardCommand is the docker run starting ForwardContainer with config, on
// the host's network so it takes the ports Homerun let go of, restarted with
// the host.
func ForwardCommand(config string) []string {
	return []string{
		"docker", "run", "-d", "--name", ForwardContainer, "--restart", "unless-stopped", "--network", "host",
		"-e", "NGINX_FORWARD_CONFIG=" + config,
		"nginx:alpine", "sh", "-c", `printf '%s' "$NGINX_FORWARD_CONFIG" > /etc/nginx/nginx.conf && exec nginx -g 'daemon off;'`,
	}
}

// MovableBindPaths is the host paths worth copying out of `docker inspect`'s
// bind-mount sources: de-duplicated, sorted, without sockets, devices and
// kernel interfaces.
func MovableBindPaths(sources []string) []string {
	paths := []string{}
	for _, source := range sources {
		path := strings.TrimSpace(source)
		if path == "" || path == "/" || slices.Contains(paths, path) || isSystemPath(path) {
			continue
		}
		paths = append(paths, path)
	}
	slices.Sort(paths)
	return paths
}

// isSystemPath reports whether path is one of systemPaths or under one.
func isSystemPath(path string) bool {
	for _, prefix := range systemPaths {
		if path+"/" == prefix || strings.HasPrefix(path, prefix) {
			return true
		}
	}
	return false
}

// ReleaseArch maps `uname -m` onto a release-asset architecture.
//
// Fails on anything but x86_64/amd64 and aarch64/arm64.
func ReleaseArch(uname string) (string, error) {
	switch strings.TrimSpace(uname) {
	case "x86_64", "amd64":
		return "amd64", nil
	case "aarch64", "arm64":
		return "arm64", nil
	default:
		return "", fmt.Errorf("The new server is %q : release binaries only cover amd64 and arm64.", strings.TrimSpace(uname))
	}
}

// MoveHost is where the moved instance is reached: --domain=, else .env's
// HOMERUN_HOST. An IP address belongs to the old server, so keeping one needs
// --domain= to say what replaces it.
//
// Fails when neither gives a usable address.
func MoveHost(domain, envFile string) (string, error) {
	if domain != "" {
		return NormalizeHost(domain), nil
	}
	host := EnvValue(envFile, "HOMERUN_HOST")
	if host == "" || loopbackHost.MatchString(host) {
		return "", errors.New("No HOMERUN_HOST in .env : pass --domain=<the domain or IP the new server is reached at>.")
	}
	if bareIP.MatchString(host) {
		return "", fmt.Errorf("This instance is reached at %s, an address that stays with this server : pass --domain=<the new server's domain or IP>.", host)
	}
	return host, nil
}

// RemoteInstallArgs is the installer command line run on the new server: the
// same user, version and image as this install, reached at host.
func RemoteInstallArgs(binary, host, username, envFile string) []string {
	version := EnvValue(envFile, "HOMERUN_VERSION")
	if version == "" {
		version = "latest"
	}
	args := []string{
		binary, "--mode=full", "--yes",
		"--user=" + username,
		"--domain=" + host,
		"--version=" + version,
	}
	image := EnvValue(envFile, "HOMERUN_IMAGE")
	if image != "" && image != release.RegistryHost+"/"+release.Repo {
		args = append(args, "--image="+image+":"+version)
	}
	return args
}

// Move moves a rootful --mode=full install from this host to target over ssh
// in two passes, so the downtime is the time it takes to send what changed,
// not everything: it checks the new server and installs Docker and rsync
// there, mirrors .env, homerun.yaml, every named volume and every host path a
// service bind-mounts while the instance keeps serving, then queues a redeploy
// of every service, stops the stack and every Homerun container and swarm
// service here (they stay down across a reboot), mirrors the difference, runs
// the installer on the new server against that data, waits for the app to
// answer and leaves a forward here passing the ports Homerun published on to
// the new server, so traffic follows before DNS does. Nothing is deleted here.
//
// With SyncOnly it stops after the live pass, and can be run as often as
// wanted before the real move.
//
// Re-runnable: once Homerun was stopped here, the finished final copies are
// recorded under <compose dir>/.move/<target>, so a second run only redoes
// what didn't finish.
//
// Fails when there's no rootful --mode=full install here, when target can't be
// reached as root without a password prompt, or when any command fails.
func Move(params MoveParams) (MoveReport, error) {
	run := params.Run
	composeDir := HomeOf(params.Username) + "/homerun"
	composePath := composeDir + "/compose.yaml"
	stateDir := composeDir + "/.move/" + unsafeStateName.ReplaceAllString(params.Target, "_")
	stoppedMarker := stateDir + "/stopped"
	report := MoveReport{ComposePath: composePath, SyncOnly: params.SyncOnly, Target: params.Target}

	if !params.DryRun && (!FileExists(composePath) || !FileExists(composeDir+"/.env")) {
		return report, fmt.Errorf("No --mode=full install found at %s : nothing to move.", composeDir)
	}
	envBytes, _ := os.ReadFile(composeDir + "/.env")
	envFile := string(envBytes)
	if strings.HasPrefix(EnvValue(envFile, "HOMERUN_DOCKER_SOCKET"), "/run/user/") {
		return report, errors.New("This install runs on rootless Docker : run --migrate-to-rootful first, then move it.")
	}
	host, err := MoveHost(params.Domain, envFile)
	if err != nil {
		return report, err
	}
	report.Host = host
	if params.SyncOnly && FileExists(stoppedMarker) {
		return report, errors.New("Homerun is already stopped here for this move : re-run without --sync-only to finish it.")
	}
	if _, err := run.Run([]string{"mkdir", "-p", stateDir}, Opts{}); err != nil {
		return report, err
	}
	steps := 8
	if params.SyncOnly {
		steps = 3
	}

	fmt.Printf("\n== 1/%d Check %s ==\n", steps, params.Target)
	remoteArch, err := checkTarget(run, params.Target, params.DryRun)
	if err != nil {
		return report, err
	}

	fmt.Printf("\n== 2/%d Docker and rsync on %s ==\n", steps, params.Target)
	if _, err := run.Run(RemoteCommand(
		params.Target, "sh", "-c",
		"command -v docker >/dev/null 2>&1 || curl -fsSL https://get.docker.com | sh; systemctl enable --now docker",
	), Opts{}); err != nil {
		return report, err
	}
	if _, err := run.Run(RemoteCommand(params.Target, "sh", "-c", EnsureRsyncScript), Opts{}); err != nil {
		return report, err
	}
	if _, err := run.Run([]string{"sh", "-c", EnsureRsyncScript}, Opts{}); err != nil {
		return report, err
	}

	stopped := FileExists(stoppedMarker)
	if !stopped {
		fmt.Printf("\n== 3/%d Mirror settings and data to %s, Homerun still running ==\n", steps, params.Target)
		if err := forgetLiveState(stateDir, params.DryRun); err != nil {
			return report, err
		}
		if err := sendSettings(run, composeDir, params.Target); err != nil {
			return report, err
		}
		bindPaths, err := recordBindPaths(run, stateDir+"/bind-paths.json")
		if err != nil {
			return report, err
		}
		external, err := syncVolumes(run, params.Target, stateDir, "")
		if err != nil {
			return report, err
		}
		report.ExternalVolumes = external
		if err := syncPaths(run, params.Target, "", bindPaths); err != nil {
			return report, err
		}
		if params.SyncOnly {
			return report, nil
		}
	}

	fmt.Printf("\n== 4/%d Stop Homerun here ==\n", steps)
	if err := queueRedeploy(run, composeDir, stateDir); err != nil {
		return report, err
	}
	bindPaths, err := recordBindPaths(run, stateDir+"/bind-paths.json")
	if err != nil {
		return report, err
	}
	ports, swarmPorts, err := recordPublishedPorts(run, stateDir+"/ports.json")
	if err != nil {
		return report, err
	}
	report.SwarmPorts = swarmPorts
	if !stopped {
		if err := stopHomerun(run, composeDir); err != nil {
			return report, err
		}
		if err := run.WriteFile(stoppedMarker, ""); err != nil {
			return report, err
		}
	}
	report.OtherNodes = otherSwarmNodes(run)

	fmt.Printf("\n== 5/%d Send what changed to %s ==\n", steps, params.Target)
	if err := sendSettings(run, composeDir, params.Target); err != nil {
		return report, err
	}
	external, err := syncVolumes(run, params.Target, stateDir, stateDir)
	if err != nil {
		return report, err
	}
	report.ExternalVolumes = external
	if err := syncPaths(run, params.Target, stateDir+"/bind-paths.synced", bindPaths); err != nil {
		return report, err
	}

	fmt.Printf("\n== 6/%d Install Homerun on %s ==\n", steps, params.Target)
	binary, err := sendInstaller(run, params.Target, remoteArch)
	if err != nil {
		return report, err
	}
	if _, err := run.Run(
		RemoteCommand(params.Target, RemoteInstallArgs(binary, host, params.Username, envFile)...),
		Opts{},
	); err != nil {
		return report, err
	}

	fmt.Printf("\n== 7/%d Wait for Homerun on %s ==\n", steps, params.Target)
	if _, err := run.Run(
		RemoteCommand(params.Target, "bash", "-c", WaitForAppScript(DashboardPort(composeDir))),
		Opts{},
	); err != nil {
		return report, err
	}

	fmt.Printf("\n== 8/%d Forward traffic from here to %s ==\n", steps, params.Target)
	report.ForwardedPorts = forwardTraffic(run, params.Target, ports)
	return report, nil
}

// forgetLiveState drops what the previous live pass listed, so volumes, bind
// mounts and ports added since are seen.
func forgetLiveState(stateDir string, dryRun bool) error {
	if dryRun {
		return nil
	}
	for _, name := range []string{"volumes.json", "bind-paths.json", "ports.json"} {
		if err := os.Remove(stateDir + "/" + name); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	return nil
}

// sendSettings copies .env and homerun.yaml next to the compose file on
// target.
func sendSettings(run Runner, composeDir, target string) error {
	_, err := run.Run([]string{"bash", "-c", fmt.Sprintf(
		"set -euo pipefail\ntar -C %s -cf - .env homerun.yaml | %s %s",
		shellQuote(composeDir), sshPrefix(target),
		shellQuote(fmt.Sprintf("mkdir -p %s && tar -C %s -xpf -", shellQuote(composeDir), shellQuote(composeDir))),
	)}, Opts{})
	return err
}

// checkTarget makes sure target answers over ssh without a prompt, as root,
// and returns its release architecture.
//
// Fails with how to fix it when any of that isn't so.
func checkTarget(run Runner, target string, dryRun bool) (string, error) {
	identity, err := run.Run(RemoteCommand(target, "sh", "-c", "id -u; uname -m"), Opts{})
	if err != nil {
		return "", fmt.Errorf(
			"Can't reach %s over ssh without a password prompt : give root on this host a key the new server accepts (sudo ssh-copy-id %s), then re-run. %w",
			target, target, err,
		)
	}
	if dryRun {
		arch, archErr := Arch()
		return arch, archErr
	}
	lines := strings.Fields(identity.Stdout)
	if len(lines) < 2 || lines[0] != "0" {
		return "", fmt.Errorf("%s isn't logged in as root : use --move-to=root@<host>.", target)
	}
	return ReleaseArch(lines[1])
}

// queueRedeploy sets the instance's redeploy-everything flag while its
// database is still here, so the app redeploys every service when it first
// boots on the new server (and here again, if this install is ever started
// back up). Done once per target.
func queueRedeploy(run Runner, composeDir, stateDir string) error {
	marker := stateDir + "/redeploy-queued"
	if FileExists(marker) {
		fmt.Println("The redeploy was already queued, skipping.")
		return nil
	}
	compose := systemDocker
	compose.Cwd = composeDir
	if _, err := run.Run(
		[]string{"docker", "compose", "-f", composeDir + "/compose.yaml", "up", "-d", "--wait", "postgres"},
		compose,
	); err != nil {
		return err
	}
	if err := RunSQL(run, composeDir, RedeployAllSQL); err != nil {
		return err
	}
	return run.WriteFile(marker, "")
}

// recordBindPaths is the host paths Homerun's containers and swarm services
// bind-mount that exist on this host, read from the state directory, or
// listed and written there on the first run (a scaled-down swarm service has
// no container left to read them from).
func recordBindPaths(run Runner, pathsFile string) ([]string, error) {
	if body, err := os.ReadFile(pathsFile); err == nil {
		var paths []string
		return paths, json.Unmarshal(body, &paths)
	}
	sources := []string{}
	for _, label := range homerunLabels {
		containers := homerunIDs(run, []string{"docker", "ps", "-aq", "--filter", "label=" + label})
		if len(containers) > 0 {
			mounts, err := run.Run(append([]string{
				"docker", "inspect", "--format",
				`{{range .Mounts}}{{if eq .Type "bind"}}{{.Source}}{{"\n"}}{{end}}{{end}}`,
			}, containers...), systemDocker)
			if err != nil {
				return nil, err
			}
			sources = append(sources, strings.Split(mounts.Stdout, "\n")...)
		}
		services := homerunIDs(run, []string{"docker", "service", "ls", "-q", "--filter", "label=" + label})
		if len(services) > 0 {
			mounts, err := run.Run(append([]string{
				"docker", "service", "inspect", "--format",
				`{{range .Spec.TaskTemplate.ContainerSpec.Mounts}}{{if eq .Type "bind"}}{{.Source}}{{"\n"}}{{end}}{{end}}`,
			}, services...), systemDocker)
			if err != nil {
				return nil, err
			}
			sources = append(sources, strings.Split(mounts.Stdout, "\n")...)
		}
	}
	paths := []string{}
	for _, path := range MovableBindPaths(sources) {
		if FileExists(path) {
			paths = append(paths, path)
		}
	}
	encoded, err := json.Marshal(paths)
	if err != nil {
		return nil, err
	}
	return paths, run.WriteFile(pathsFile, string(encoded))
}

// homerunIDs is the ids a `docker ... -q` listing prints, none when it fails
// (`docker service ls` on a host that isn't a swarm manager).
func homerunIDs(run Runner, listing []string) []string {
	result, err := run.Run(listing, systemDocker)
	if err != nil {
		return nil
	}
	return strings.Fields(result.Stdout)
}

// stopHomerun stops the compose stack, scales every Homerun swarm service to
// zero and stops every Homerun container with its restart policy dropped, so
// nothing writes to a volume while it's copied and nothing comes back here
// after a reboot.
func stopHomerun(run Runner, composeDir string) error {
	compose := systemDocker
	compose.Cwd = composeDir
	stop := []string{"docker", "compose", "-f", composeDir + "/compose.yaml"}
	if FileExists(composeDir + "/compose.swarm.yaml") {
		stop = append(stop, "-f", composeDir+"/compose.swarm.yaml")
	}
	if _, err := run.Run(append(stop, "stop"), compose); err != nil {
		return err
	}
	for _, label := range homerunLabels {
		services := homerunIDs(run, []string{"docker", "service", "ls", "-q", "--filter", "label=" + label})
		if len(services) > 0 {
			scale := []string{"docker", "service", "scale", "--detach"}
			for _, service := range services {
				scale = append(scale, service+"=0")
			}
			if _, err := run.Run(scale, systemDocker); err != nil {
				return err
			}
		}
		containers := homerunIDs(run, []string{"docker", "ps", "-aq", "--filter", "label=" + label})
		if len(containers) == 0 {
			continue
		}
		if _, err := run.Run(append([]string{"docker", "update", "--restart", "no"}, containers...), systemDocker); err != nil {
			return err
		}
		if _, err := run.Run(append([]string{"docker", "stop"}, containers...), systemDocker); err != nil {
			return err
		}
	}
	return nil
}

// otherSwarmNodes is how many nodes besides this one are in its swarm, 0 when
// it isn't a manager.
func otherSwarmNodes(run Runner) int {
	nodes := homerunIDs(run, []string{"docker", "node", "ls", "-q"})
	if len(nodes) < 2 {
		return 0
	}
	return len(nodes) - 1
}

// syncVolumes creates every named volume of this host's system daemon on
// target when it isn't there yet, labels and driver options included so
// compose still owns its own, and mirrors each one's files across. A volume
// whose data lives outside Docker is created, not copied, and returned for
// the report. With a markerDir, each finished volume is recorded there and
// skipped on the next run; with none, it's the live pass, made while
// everything still runs.
func syncVolumes(run Runner, target, stateDir, markerDir string) ([]string, error) {
	volumes, err := RecordVolumes(run, true, systemDocker, stateDir+"/volumes.json")
	if err != nil {
		return nil, err
	}
	return syncVolumeList(run, target, volumes, markerDir)
}

// syncVolumeList is syncVolumes over volumes already listed.
func syncVolumeList(run Runner, target string, volumes []VolumeDefinition, markerDir string) ([]string, error) {
	external := []string{}
	for _, volume := range volumes {
		if HoldsDataElsewhere(volume) {
			external = append(external, fmt.Sprintf("%s (%s)", volume.Name, volume.Options["device"]))
		}
		marker := ""
		if markerDir != "" {
			marker = markerDir + "/" + volume.Name + ".synced"
			if FileExists(marker) {
				fmt.Printf("%s already sent, skipping.\n", volume.Name)
				continue
			}
		}
		if _, err := run.Run(RemoteShell(target,
			fmt.Sprintf("docker volume inspect %s >/dev/null 2>&1 || %s", shellQuote(volume.Name), shellJoin(VolumeCreateCommand(volume))),
		), Opts{}); err != nil {
			return nil, err
		}
		if !HoldsDataElsewhere(volume) {
			source, err := volumeMountpoint(run, []string{"docker", "volume", "inspect", "--format", "{{.Mountpoint}}", volume.Name}, volume.Name)
			if err != nil {
				return nil, err
			}
			destination, err := volumeMountpoint(run, RemoteCommand(target, "docker", "volume", "inspect", "--format", "{{.Mountpoint}}", volume.Name), volume.Name)
			if err != nil {
				return nil, err
			}
			if _, err := run.Run([]string{"bash", "-c", VolumeSyncScript(source, destination, target, markerDir == "")}, Opts{}); err != nil {
				return nil, err
			}
		}
		if marker != "" {
			if err := run.WriteFile(marker, ""); err != nil {
				return nil, err
			}
		}
	}
	return external, nil
}

// volumeMountpoint is the directory a volume's files live in, as inspect
// prints it, or Docker's default location when it prints nothing (--dry-run).
func volumeMountpoint(run Runner, inspect []string, name string) (string, error) {
	result, err := run.Run(inspect, systemDocker)
	if err != nil {
		return "", err
	}
	if mountpoint := strings.TrimSpace(result.Stdout); mountpoint != "" {
		return mountpoint, nil
	}
	return "/var/lib/docker/volumes/" + name + "/_data", nil
}

// syncPaths mirrors the bind-mounted host paths to target in one rsync, and
// records it in marker when one is given; with none, it's the live pass.
func syncPaths(run Runner, target, marker string, paths []string) error {
	if len(paths) == 0 || (marker != "" && FileExists(marker)) {
		return nil
	}
	if _, err := run.Run([]string{"bash", "-c", PathSyncScript(paths, target, marker == "")}, Opts{}); err != nil {
		return err
	}
	if marker == "" {
		return nil
	}
	return run.WriteFile(marker, "")
}

// recordPublishedPorts is the host ports Homerun's running containers publish
// and the ones its swarm services publish through the routing mesh, read from
// the state directory once Homerun was stopped, or listed and written there.
func recordPublishedPorts(run Runner, portsFile string) ([]PublishedPort, []string, error) {
	var recorded struct {
		Containers []PublishedPort `json:"containers"`
		Swarm      []string        `json:"swarm"`
	}
	if body, err := os.ReadFile(portsFile); err == nil {
		return recorded.Containers, recorded.Swarm, json.Unmarshal(body, &recorded)
	}
	lines := []string{}
	swarm := []string{}
	for _, label := range append([]string{"com.docker.compose.project=homerun"}, homerunLabels...) {
		containers := homerunIDs(run, []string{"docker", "ps", "-q", "--filter", "label=" + label})
		if len(containers) > 0 {
			published, err := run.Run(append([]string{
				"docker", "inspect", "--format",
				`{{range $port, $bindings := .HostConfig.PortBindings}}{{range $bindings}}{{.HostIp}}|{{.HostPort}}|{{$port}}{{"\n"}}{{end}}{{end}}`,
			}, containers...), systemDocker)
			if err != nil {
				return nil, nil, err
			}
			lines = append(lines, strings.Split(published.Stdout, "\n")...)
		}
		services := homerunIDs(run, []string{"docker", "service", "ls", "-q", "--filter", "label=" + label})
		if len(services) > 0 {
			published, err := run.Run(append([]string{
				"docker", "service", "inspect", "--format",
				`{{range .Endpoint.Ports}}{{if eq .PublishMode "ingress"}}{{.PublishedPort}}/{{.Protocol}}{{"\n"}}{{end}}{{end}}`,
			}, services...), systemDocker)
			if err != nil {
				return nil, nil, err
			}
			for _, port := range strings.Fields(published.Stdout) {
				if !slices.Contains(swarm, port) {
					swarm = append(swarm, port)
				}
			}
		}
	}
	slices.Sort(swarm)
	recorded.Containers = PublishedPorts(lines)
	recorded.Swarm = swarm
	encoded, err := json.Marshal(recorded)
	if err != nil {
		return nil, nil, err
	}
	return recorded.Containers, recorded.Swarm, run.WriteFile(portsFile, string(encoded))
}

// forwardTraffic starts ForwardContainer here, passing ports on to target's
// address, and returns the ports it forwards. A forward that can't start is
// reported and skipped: the move itself is done.
func forwardTraffic(run Runner, target string, ports []PublishedPort) []PublishedPort {
	if len(ports) == 0 {
		fmt.Println("Homerun published no port here, nothing to forward.")
		return nil
	}
	address := targetAddress(run, target)
	run.RunOK([]string{"docker", "rm", "-f", ForwardContainer}, systemDocker)
	if !run.RunOK(ForwardCommand(ForwardConfig(address, ports)), systemDocker) {
		fmt.Println("The forward didn't start : point DNS at the new server now.")
		return nil
	}
	return ports
}

// targetAddress is the host ssh connects to for target, a Host alias resolved
// through root's ssh config, or target without its user when ssh -G can't
// say.
func targetAddress(run Runner, target string) string {
	result, err := run.Run(append(append([]string{"ssh", "-G"}, sshOptions...), target), Opts{})
	if err == nil {
		for line := range strings.SplitSeq(result.Stdout, "\n") {
			if hostname, found := strings.CutPrefix(line, "hostname "); found && strings.TrimSpace(hostname) != "" {
				return strings.TrimSpace(hostname)
			}
		}
	}
	_, address, found := strings.Cut(target, "@")
	if !found {
		return target
	}
	return address
}

// sendInstaller puts an installer binary on target and returns its path: this
// very binary when both hosts share an architecture, else this release's
// build for target's, downloaded there.
func sendInstaller(run Runner, target, remoteArch string) (string, error) {
	const binary = "/usr/local/bin/homerun-installer"
	staging := binary + ".download"
	localArch, err := Arch()
	if err != nil {
		return "", err
	}
	if remoteArch == localArch {
		self, err := os.Executable()
		if err != nil {
			return "", err
		}
		_, err = run.Run([]string{"bash", "-c", fmt.Sprintf(
			"set -euo pipefail\n%s %s < %s",
			sshPrefix(target),
			shellQuote(fmt.Sprintf("cat > %s && chmod +x %s && mv -f %s %s", staging, staging, staging, binary)),
			shellQuote(self),
		)}, Opts{})
		return binary, err
	}
	url := release.AssetURL("v"+buildinfo.Version, "homerun-installer-"+remoteArch+".gz")
	_, err = run.Run(RemoteCommand(target, "sh", "-c", fmt.Sprintf(
		"curl -fsSL %s | gunzip -c > %s && chmod +x %s && mv -f %s %s",
		shellQuote(url), staging, staging, staging, binary,
	)), Opts{})
	return binary, err
}
