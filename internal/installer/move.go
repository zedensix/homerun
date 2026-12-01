package installer

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"regexp"
	"slices"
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
	Host            string
	// OtherNodes is how many swarm nodes besides this one are left joined to
	// the old manager.
	OtherNodes int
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
	quoted := make([]string, len(command))
	for index, argument := range command {
		quoted[index] = shellQuote(argument)
	}
	return append(append([]string{"ssh"}, sshOptions...), target, strings.Join(quoted, " "))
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

// VolumeTransferScript is a bash script streaming one volume's files from this
// host's system daemon into the same-named volume on target, through a
// throwaway alpine container on each side, ownership carried numerically.
func VolumeTransferScript(name, target string) string {
	return fmt.Sprintf(
		"set -euo pipefail\ndocker run --rm -v %s:/from:ro alpine:3 tar -C /from --numeric-owner -cf - . | %s %s",
		name, sshPrefix(target),
		shellQuote(fmt.Sprintf("docker run --rm -i -v %s:/to alpine:3 tar -C /to --numeric-owner -xf -", name)),
	)
}

// PathTransferScript is a bash script copying files and directories from this
// host to the same absolute paths on target, ownership and permissions kept.
func PathTransferScript(paths []string, target string) string {
	relative := make([]string, len(paths))
	for index, path := range paths {
		relative[index] = shellQuote(strings.TrimPrefix(path, "/"))
	}
	return fmt.Sprintf(
		"set -euo pipefail\ntar -C / --numeric-owner -cf - %s | %s %s",
		strings.Join(relative, " "), sshPrefix(target),
		shellQuote("tar -C / --numeric-owner -xpf -"),
	)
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

// Move moves a rootful --mode=full install from this host to target over ssh:
// it checks the new server and installs Docker there, queues a redeploy of
// every service in this instance's database, stops the stack and every
// Homerun container and swarm service here (they stay down across a reboot),
// copies .env, homerun.yaml, every named volume and every host path a service
// bind-mounts, then runs the installer on the new server against that data and
// waits for the app to answer. Nothing is deleted here.
//
// Re-runnable: finished copies are recorded under <compose dir>/.move/<target>,
// so a second run only redoes what didn't finish.
//
// Fails when there's no rootful --mode=full install here, when target can't be
// reached as root without a password prompt, or when any command fails.
func Move(params MoveParams) (MoveReport, error) {
	run := params.Run
	composeDir := HomeOf(params.Username) + "/homerun"
	composePath := composeDir + "/compose.yaml"
	stateDir := composeDir + "/.move/" + unsafeStateName.ReplaceAllString(params.Target, "_")
	report := MoveReport{ComposePath: composePath, Target: params.Target}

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
	if _, err := run.Run([]string{"mkdir", "-p", stateDir}, Opts{}); err != nil {
		return report, err
	}

	fmt.Printf("\n== 1/6 Check %s ==\n", params.Target)
	remoteArch, err := checkTarget(run, params.Target, params.DryRun)
	if err != nil {
		return report, err
	}

	fmt.Printf("\n== 2/6 Docker on %s ==\n", params.Target)
	if _, err := run.Run(RemoteCommand(
		params.Target, "sh", "-c",
		"command -v docker >/dev/null 2>&1 || curl -fsSL https://get.docker.com | sh; systemctl enable --now docker",
	), Opts{}); err != nil {
		return report, err
	}

	fmt.Println("\n== 3/6 Stop Homerun here ==")
	if err := queueRedeploy(run, composeDir, stateDir); err != nil {
		return report, err
	}
	bindPaths, err := recordBindPaths(run, stateDir+"/bind-paths.json")
	if err != nil {
		return report, err
	}
	if err := stopHomerun(run, composeDir); err != nil {
		return report, err
	}
	report.OtherNodes = otherSwarmNodes(run)

	fmt.Printf("\n== 4/6 Copy settings and data to %s ==\n", params.Target)
	if _, err := run.Run([]string{"bash", "-c", fmt.Sprintf(
		"set -euo pipefail\ntar -C %s -cf - .env homerun.yaml | %s %s",
		shellQuote(composeDir), sshPrefix(params.Target),
		shellQuote(fmt.Sprintf("mkdir -p %s && tar -C %s -xpf -", shellQuote(composeDir), shellQuote(composeDir))),
	)}, Opts{}); err != nil {
		return report, err
	}
	external, err := transferVolumes(run, params.Target, stateDir)
	if err != nil {
		return report, err
	}
	report.ExternalVolumes = external
	if err := transferPaths(run, params.Target, stateDir, bindPaths); err != nil {
		return report, err
	}

	fmt.Printf("\n== 5/6 Install Homerun on %s ==\n", params.Target)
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

	fmt.Printf("\n== 6/6 Wait for Homerun on %s ==\n", params.Target)
	if _, err := run.Run(
		RemoteCommand(params.Target, "bash", "-c", WaitForAppScript(DashboardPort(composeDir))),
		Opts{},
	); err != nil {
		return report, err
	}
	return report, nil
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

// transferVolumes recreates every named volume of this host's system daemon on
// target, labels and driver options included so compose still owns its own,
// and streams each one's files across. A volume whose data lives outside
// Docker is recreated, not copied, and returned for the report.
func transferVolumes(run Runner, target, stateDir string) ([]string, error) {
	volumes, err := RecordVolumes(run, true, systemDocker, stateDir+"/volumes.json")
	if err != nil {
		return nil, err
	}
	external := []string{}
	for _, volume := range volumes {
		marker := stateDir + "/" + volume.Name + ".copied"
		if HoldsDataElsewhere(volume) {
			external = append(external, fmt.Sprintf("%s (%s)", volume.Name, volume.Options["device"]))
		}
		if FileExists(marker) {
			fmt.Printf("%s already copied, skipping.\n", volume.Name)
			continue
		}
		run.RunOK(RemoteCommand(target, "docker", "volume", "rm", "-f", volume.Name), Opts{})
		if _, err := run.Run(RemoteCommand(target, VolumeCreateCommand(volume)...), Opts{}); err != nil {
			return nil, err
		}
		if !HoldsDataElsewhere(volume) {
			if _, err := run.Run([]string{"bash", "-c", VolumeTransferScript(volume.Name, target)}, Opts{}); err != nil {
				return nil, err
			}
		}
		if err := run.WriteFile(marker, ""); err != nil {
			return nil, err
		}
	}
	return external, nil
}

// transferPaths copies the bind-mounted host paths to target in one stream,
// once.
func transferPaths(run Runner, target, stateDir string, paths []string) error {
	marker := stateDir + "/bind-paths.copied"
	if len(paths) == 0 || FileExists(marker) {
		return nil
	}
	if _, err := run.Run([]string{"bash", "-c", PathTransferScript(paths, target)}, Opts{}); err != nil {
		return err
	}
	return run.WriteFile(marker, "")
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
