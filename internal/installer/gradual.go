package installer

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"slices"
	"strings"
)

// MigrationNodeLabel is the node label the Migration page pins services with,
// each node labelled with its own id.
const MigrationNodeLabel = "homerun.node"

// controlPlaneLabels mark the containers that make up Homerun itself on the
// manager: its compose stack and the core and infra containers it starts,
// never a deployed service.
var controlPlaneLabels = []string{"com.docker.compose.project=homerun", "homerun.core", "homerun.infra"}

// SwarmState is what `docker info` says about a daemon's swarm membership.
type SwarmState struct {
	ControlAvailable bool
	NodeAddr         string
	NodeID           string
	State            string
}

// swarmStateFormat prints SwarmState's fields, one per line.
const swarmStateFormat = "{{.Swarm.LocalNodeState}}\n{{.Swarm.NodeID}}\n{{.Swarm.ControlAvailable}}\n{{.Swarm.NodeAddr}}"

// ParseSwarmState reads swarmStateFormat's output.
func ParseSwarmState(output string) SwarmState {
	lines := strings.Split(strings.TrimSpace(output), "\n")
	for len(lines) < 4 {
		lines = append(lines, "")
	}
	return SwarmState{
		State:            strings.TrimSpace(lines[0]),
		NodeID:           strings.TrimSpace(lines[1]),
		ControlAvailable: strings.TrimSpace(lines[2]) == "true",
		NodeAddr:         strings.TrimSpace(lines[3]),
	}
}

// RouteSourceScript prints the address this host reaches address from, the
// one it should advertise to a swarm managed there.
func RouteSourceScript(address string) string {
	return fmt.Sprintf("ip -4 route get %s | sed -n 's/.* src \\([0-9.]*\\).*/\\1/p' | head -n 1", shellQuote(address))
}

// JoinParams is everything --move-to=... --gradual needs.
type JoinParams struct {
	DryRun   bool
	Run      Runner
	Target   string
	Username string
}

// JoinReport says which node the new server became.
type JoinReport struct {
	AlreadyJoined bool
	NodeID        string
	Target        string
}

// JoinAsNode prepares target to take this instance's services over one by
// one: it checks it, installs Docker and rsync there, copies .env and
// homerun.yaml so it already holds this instance's settings and secrets, and
// joins it to this host's swarm as a worker. Homerun keeps running here,
// nothing stops; the services then move from the dashboard's Migration page.
//
// Fails when this host isn't a swarm manager, when target already belongs to
// another swarm, or when any command fails.
func JoinAsNode(params JoinParams) (JoinReport, error) {
	run := params.Run
	composeDir := HomeOf(params.Username) + "/homerun"
	report := JoinReport{Target: params.Target}
	if !params.DryRun && !FileExists(composeDir+"/.env") {
		return report, fmt.Errorf("No --mode=full install found at %s : nothing to move.", composeDir)
	}
	local, err := localSwarm(run, params.DryRun)
	if err != nil {
		return report, err
	}

	fmt.Printf("\n== 1/5 Check %s ==\n", params.Target)
	if _, err := checkTarget(run, params.Target, params.DryRun); err != nil {
		return report, err
	}

	fmt.Printf("\n== 2/5 Docker and rsync on %s ==\n", params.Target)
	if err := prepareTarget(run, params.Target); err != nil {
		return report, err
	}

	fmt.Printf("\n== 3/5 Copy this instance's settings to %s ==\n", params.Target)
	if err := sendSettings(run, composeDir, params.Target); err != nil {
		return report, err
	}

	fmt.Printf("\n== 4/5 Keep every service on this node ==\n")
	nodeID := local.NodeID
	if params.DryRun && nodeID == "" {
		nodeID = "<this node>"
	}
	if err := PinServicesHere(run, composeDir, nodeID); err != nil {
		return report, err
	}

	fmt.Printf("\n== 5/5 Join %s to this swarm ==\n", params.Target)
	remote, err := remoteSwarm(run, params.Target)
	if err != nil {
		return report, err
	}
	members := homerunIDs(run, []string{"docker", "node", "ls", "-q"})
	if remote.State == "active" && slices.Contains(members, remote.NodeID) {
		fmt.Printf("%s already is node %s of this swarm, skipping.\n", params.Target, remote.NodeID)
		report.AlreadyJoined = true
		report.NodeID = remote.NodeID
		return report, nil
	}
	if remote.State == "active" || remote.State == "pending" {
		return report, fmt.Errorf("%s already belongs to another swarm : run `docker swarm leave --force` there first (it stops that swarm's services), then re-run.", params.Target)
	}
	token, err := run.Run([]string{"docker", "swarm", "join-token", "-q", "worker"}, systemDocker)
	if err != nil {
		return report, err
	}
	managerAddress := local.NodeAddr
	advertise, err := run.Run(RemoteShell(params.Target, RouteSourceScript(managerAddress)), Opts{})
	if err != nil {
		return report, err
	}
	join := []string{"docker", "swarm", "join", "--token", strings.TrimSpace(token.Stdout)}
	if address := strings.TrimSpace(advertise.Stdout); address != "" {
		join = append(join, "--advertise-addr", address)
	}
	if _, err := run.Run(RemoteCommand(params.Target, append(join, managerAddress+":2377")...), Opts{}); err != nil {
		return report, fmt.Errorf("%s couldn't join the swarm at %s:2377 : both hosts must reach each other on 2377/tcp, 7946/tcp+udp and 4789/udp. %w", params.Target, managerAddress, err)
	}
	joined, err := remoteSwarm(run, params.Target)
	if err != nil {
		return report, err
	}
	report.NodeID = joined.NodeID
	return report, nil
}

// PromoteParams is everything --move-to=... --promote needs.
type PromoteParams struct {
	Domain   string
	DryRun   bool
	Run      Runner
	Target   string
	Username string
}

// PromoteReport is what the operator still has to deal with by hand.
type PromoteReport struct {
	ComposePath    string
	ForwardedPorts []PublishedPort
	Host           string
	// LeftContainers are deployed services still running as plain
	// containers here, which the new manager can't reach.
	LeftContainers []string
	Target         string
	// Tunneled is whether Homerun is reached through its Pangolin tunnel,
	// which the new manager starts again, so DNS stays as it is.
	Tunneled bool
}

// Promote hands the swarm over to target once services were moved there from
// the Migration page: it mirrors Homerun's own data (its compose stack's and
// core containers' volumes and bind paths) while it runs, stops the compose
// stack and core containers here, sends what changed, promotes target to
// swarm manager and demotes this host to a worker, starts Homerun on target
// and forwards the ports it published here. Swarm services are never touched:
// the ones still placed here keep running here, now as a worker's tasks.
//
// Re-runnable like Move: what happened after the stop is recorded under
// <compose dir>/.move/<target>.
//
// Fails when target isn't a node of this swarm, when there's no rootful
// --mode=full install here, or when any command fails.
func Promote(params PromoteParams) (PromoteReport, error) {
	run := params.Run
	composeDir := HomeOf(params.Username) + "/homerun"
	composePath := composeDir + "/compose.yaml"
	stateDir := composeDir + "/.move/" + unsafeStateName.ReplaceAllString(params.Target, "_")
	stoppedMarker := stateDir + "/control-plane-stopped"
	report := PromoteReport{ComposePath: composePath, Target: params.Target}

	if !params.DryRun && (!FileExists(composePath) || !FileExists(composeDir+"/.env")) {
		return report, fmt.Errorf("No --mode=full install found at %s : nothing to move.", composeDir)
	}
	envBytes, _ := os.ReadFile(composeDir + "/.env")
	envFile := string(envBytes)
	host, err := MoveHost(params.Domain, envFile)
	if err != nil {
		return report, err
	}
	report.Host = host
	stopped := FileExists(stoppedMarker)
	local := SwarmState{}
	if !stopped {
		local, err = localSwarm(run, params.DryRun)
		if err != nil {
			return report, err
		}
	}
	if _, err := run.Run([]string{"mkdir", "-p", stateDir}, Opts{}); err != nil {
		return report, err
	}

	fmt.Printf("\n== 1/8 Check %s ==\n", params.Target)
	remoteArch, err := checkTarget(run, params.Target, params.DryRun)
	if err != nil {
		return report, err
	}
	remote, err := remoteSwarm(run, params.Target)
	if err != nil {
		return report, err
	}
	if !params.DryRun && !stopped && !slices.Contains(homerunIDs(run, []string{"docker", "node", "ls", "-q"}), remote.NodeID) {
		return report, fmt.Errorf("%s isn't a node of this swarm : run --move-to=%s --gradual first.", params.Target, params.Target)
	}

	fmt.Printf("\n== 2/8 Docker and rsync on %s ==\n", params.Target)
	if err := prepareTarget(run, params.Target); err != nil {
		return report, err
	}

	if !stopped {
		fmt.Printf("\n== 3/8 Mirror Homerun's own data to %s, still running ==\n", params.Target)
		if err := forgetControlPlaneState(stateDir, params.DryRun); err != nil {
			return report, err
		}
		if err := sendSettings(run, composeDir, params.Target); err != nil {
			return report, err
		}
		volumes, paths, err := recordControlPlane(run, stateDir)
		if err != nil {
			return report, err
		}
		if _, err := syncVolumeList(run, params.Target, volumes, ""); err != nil {
			return report, err
		}
		if err := syncPaths(run, params.Target, "", paths); err != nil {
			return report, err
		}
	}

	fmt.Printf("\n== 4/8 Stop Homerun here, services keep running ==\n")
	volumes, paths, err := recordControlPlane(run, stateDir)
	if err != nil {
		return report, err
	}
	ports, _, err := recordPublishedPorts(run, stateDir+"/ports.json")
	if err != nil {
		return report, err
	}
	report.LeftContainers = leftContainers(run)
	report.Tunneled = behindTunnel(run, stateDir+"/tunneled")
	if !stopped {
		if err := stopControlPlane(run, composeDir); err != nil {
			return report, err
		}
		if err := run.WriteFile(stoppedMarker, local.NodeID); err != nil {
			return report, err
		}
	}

	fmt.Printf("\n== 5/8 Send what changed to %s ==\n", params.Target)
	if err := sendSettings(run, composeDir, params.Target); err != nil {
		return report, err
	}
	if _, err := syncVolumeList(run, params.Target, volumes, stateDir); err != nil {
		return report, err
	}
	if err := syncPaths(run, params.Target, stateDir+"/control-plane-paths.synced", paths); err != nil {
		return report, err
	}

	fmt.Printf("\n== 6/8 Make %s the swarm manager ==\n", params.Target)
	localID := local.NodeID
	if stopped {
		recorded, _ := os.ReadFile(stoppedMarker)
		localID = strings.TrimSpace(string(recorded))
	}
	if err := handOverSwarm(run, params.Target, remote.NodeID, localID, stateDir); err != nil {
		return report, err
	}

	fmt.Printf("\n== 7/8 Start Homerun on %s ==\n", params.Target)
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
	if _, err := run.Run(
		RemoteCommand(params.Target, "bash", "-c", WaitForAppScript(DashboardPort(composeDir))),
		Opts{},
	); err != nil {
		return report, err
	}

	fmt.Printf("\n== 8/8 Forward traffic from here to %s ==\n", params.Target)
	report.ForwardedPorts = forwardTraffic(run, params.Target, ports)
	return report, nil
}

// PinServicesSQL pins every swarm service no migration pinned yet to node
// nodeID with the Migration page's homerun.node label, keeping its other
// placement rules, and prints the swarm service id of every service pinned
// there. A placement the app stored as a JSON string is read as the object it
// holds.
func PinServicesSQL(nodeID string) string {
	pin := strings.ReplaceAll(MigrationNodeLabel+"=="+nodeID, "'", "''")
	placement := `(CASE jsonb_typeof(swarm_placement) WHEN 'string' THEN (swarm_placement #>> '{}')::jsonb ELSE swarm_placement END)`
	return `WITH pinned AS (UPDATE service SET swarm_placement = jsonb_build_object(` +
		`'constraints', COALESCE(` + placement + `->'constraints', '[]'::jsonb) || jsonb_build_array('` + pin + `'), ` +
		`'preferences', COALESCE(` + placement + `->'preferences', '[]'::jsonb), ` +
		`'roles', '["manager","worker"]'::jsonb) ` +
		`WHERE swarm_service_id IS NOT NULL AND NOT EXISTS (` +
		`SELECT 1 FROM jsonb_array_elements_text(COALESCE(` + placement + `->'constraints', '[]'::jsonb)) AS c(value) ` +
		`WHERE regexp_replace(regexp_replace(c.value, '\s', '', 'g'), '^node\.labels\.', '') LIKE '` + MigrationNodeLabel + `==%') ` +
		`RETURNING swarm_service_id) ` +
		`SELECT swarm_service_id FROM pinned UNION ` +
		`SELECT swarm_service_id FROM service WHERE swarm_service_id IS NOT NULL AND ` + placement + `->'constraints' ? '` + pin + `'`
}

// PinServicesHere keeps every deployed swarm service on node nodeID, the one
// its data is on, until the Migration page moves it: once a second node
// joins, swarm would otherwise be free to restart a service there, on empty
// volumes. Labels the node, pins the services in the database so their next
// deploy keeps the pin, and adds the constraint to the running services that
// lack it, which restarts each of those once, here.
//
// Fails when nodeID is empty, or when the label, the query or a service
// update does.
func PinServicesHere(run Runner, composeDir, nodeID string) error {
	if nodeID == "" {
		return errors.New("This node's swarm id is unknown, so nothing can be pinned to it.")
	}
	if _, err := run.Run([]string{"docker", "node", "update", "--label-add", MigrationNodeLabel + "=" + nodeID, nodeID}, systemDocker); err != nil {
		return err
	}
	ids, err := QuerySQL(run, composeDir, PinServicesSQL(nodeID))
	if err != nil {
		return err
	}
	constraint := "node.labels." + MigrationNodeLabel + "==" + nodeID
	for _, id := range ids {
		current, err := run.Run([]string{"docker", "service", "inspect", "--format", "{{json .Spec.TaskTemplate.Placement.Constraints}}", id}, systemDocker)
		if err != nil {
			fmt.Printf("Swarm service %s is gone, skipping.\n", id)
			continue
		}
		if strings.Contains(current.Stdout, `"`+constraint+`"`) {
			continue
		}
		if _, err := run.Run([]string{"docker", "service", "update", "--detach", "--constraint-add", constraint, id}, systemDocker); err != nil {
			return err
		}
	}
	return nil
}

// localSwarm is this host's swarm state, refused unless it's a manager.
func localSwarm(run Runner, dryRun bool) (SwarmState, error) {
	result, err := run.Run([]string{"docker", "info", "--format", swarmStateFormat}, systemDocker)
	if err != nil {
		return SwarmState{}, err
	}
	state := ParseSwarmState(result.Stdout)
	if !dryRun && !state.ControlAvailable {
		return state, errors.New("This host isn't a swarm manager : switch Homerun to Swarm on Settings, Docker first.")
	}
	return state, nil
}

// remoteSwarm is target's swarm state.
func remoteSwarm(run Runner, target string) (SwarmState, error) {
	result, err := run.Run(RemoteCommand(target, "docker", "info", "--format", swarmStateFormat), Opts{})
	if err != nil {
		return SwarmState{}, err
	}
	return ParseSwarmState(result.Stdout), nil
}

// prepareTarget installs Docker on target and rsync on both hosts when
// they're missing.
func prepareTarget(run Runner, target string) error {
	if _, err := run.Run(RemoteCommand(
		target, "sh", "-c",
		"command -v docker >/dev/null 2>&1 || curl -fsSL https://get.docker.com | sh; systemctl enable --now docker",
	), Opts{}); err != nil {
		return err
	}
	if _, err := run.Run(RemoteCommand(target, "sh", "-c", EnsureRsyncScript), Opts{}); err != nil {
		return err
	}
	_, err := run.Run([]string{"sh", "-c", EnsureRsyncScript}, Opts{})
	return err
}

// forgetControlPlaneState drops what the previous live pass listed.
func forgetControlPlaneState(stateDir string, dryRun bool) error {
	if dryRun {
		return nil
	}
	for _, name := range []string{"control-plane.json", "ports.json"} {
		if err := os.Remove(stateDir + "/" + name); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
	}
	return nil
}

// controlPlane is what recordControlPlane keeps between runs.
type controlPlane struct {
	Paths   []string           `json:"paths"`
	Volumes []VolumeDefinition `json:"volumes"`
}

// recordControlPlane is the volumes and host paths Homerun's own containers
// use, read from the state directory, or listed from them and written there.
func recordControlPlane(run Runner, stateDir string) ([]VolumeDefinition, []string, error) {
	file := stateDir + "/control-plane.json"
	var recorded controlPlane
	if body, err := os.ReadFile(file); err == nil {
		return recorded.Volumes, recorded.Paths, json.Unmarshal(body, &recorded)
	}
	names := []string{}
	sources := []string{}
	for _, label := range controlPlaneLabels {
		listed := homerunIDs(run, []string{"docker", "volume", "ls", "-q", "--filter", "label=" + label})
		names = append(names, listed...)
		containers := homerunIDs(run, []string{"docker", "ps", "-aq", "--filter", "label=" + label})
		if len(containers) == 0 {
			continue
		}
		mounts, err := run.Run(append([]string{
			"docker", "inspect", "--format",
			`{{range .Mounts}}{{.Type}} {{if eq .Type "volume"}}{{.Name}}{{else}}{{.Source}}{{end}}{{"\n"}}{{end}}`,
		}, containers...), systemDocker)
		if err != nil {
			return nil, nil, err
		}
		for line := range strings.SplitSeq(mounts.Stdout, "\n") {
			kind, source, found := strings.Cut(strings.TrimSpace(line), " ")
			if !found {
				continue
			}
			switch kind {
			case "volume":
				names = append(names, source)
			case "bind":
				sources = append(sources, source)
			}
		}
	}
	names = CopyableVolumes(names)
	slices.Sort(names)
	names = slices.Compact(names)
	recorded.Volumes = []VolumeDefinition{}
	if len(names) > 0 {
		inspected, err := run.Run(append([]string{"docker", "volume", "inspect"}, names...), systemDocker)
		if err != nil {
			return nil, nil, err
		}
		if strings.TrimSpace(inspected.Stdout) != "" {
			if err := json.Unmarshal([]byte(inspected.Stdout), &recorded.Volumes); err != nil {
				return nil, nil, err
			}
		}
	}
	recorded.Paths = []string{}
	for _, path := range MovableBindPaths(sources) {
		if FileExists(path) {
			recorded.Paths = append(recorded.Paths, path)
		}
	}
	encoded, err := json.MarshalIndent(recorded, "", "  ")
	if err != nil {
		return nil, nil, err
	}
	return recorded.Volumes, recorded.Paths, run.WriteFile(file, string(encoded))
}

// leftContainers is the deployed services still running here as plain
// containers rather than swarm services: a swarm task's container carries a
// task id, a plain container none.
func leftContainers(run Runner) []string {
	result, err := run.Run([]string{"docker", "ps", "--filter", "label=homerun.managed=true", "--format", `{{.Names}} {{.Label "com.docker.swarm.task.id"}}`}, systemDocker)
	if err != nil {
		return nil
	}
	names := []string{}
	for _, line := range strings.Split(result.Stdout, "\n") {
		if fields := strings.Fields(line); len(fields) == 1 {
			names = append(names, fields[0])
		}
	}
	return names
}

// behindTunnel is whether a Pangolin tunnel (newt) runs here as a core
// container or swarm service, recorded in marker before the stop so a re-run
// after it still knows.
func behindTunnel(run Runner, marker string) bool {
	if FileExists(marker) {
		return true
	}
	for _, list := range [][]string{
		{"docker", "ps", "-a", "--filter", "label=homerun.core", "--format", "{{.Image}}"},
		{"docker", "service", "ls", "--filter", "label=homerun.core", "--format", "{{.Image}}"},
	} {
		result, err := run.Run(list, systemDocker)
		if err == nil && strings.Contains(result.Stdout, "fosrl/newt") {
			if err := run.WriteFile(marker, ""); err != nil {
				fmt.Printf("Couldn't record the tunnel in %s: %v\n", marker, err)
			}
			return true
		}
	}
	return false
}

// stopControlPlane stops Homerun's compose stack and the core and infra
// containers it started, restart policy dropped so a reboot brings nothing
// back here. Swarm services, deployed or core, keep running.
func stopControlPlane(run Runner, composeDir string) error {
	compose := systemDocker
	compose.Cwd = composeDir
	stop := []string{"docker", "compose", "-f", composeDir + "/compose.yaml"}
	if FileExists(composeDir + "/compose.swarm.yaml") {
		stop = append(stop, "-f", composeDir+"/compose.swarm.yaml")
	}
	if _, err := run.Run(append(stop, "stop"), compose); err != nil {
		return err
	}
	for _, label := range []string{"homerun.core", "homerun.infra"} {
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

// handOverSwarm promotes target's node to manager, waits until it leads, then
// demotes this host's node from there, so the swarm never runs with two
// managers longer than it takes, since losing one of two loses the quorum.
// Done once per target.
func handOverSwarm(run Runner, target, targetID, localID, stateDir string) error {
	marker := stateDir + "/swarm-handed-over"
	if FileExists(marker) {
		fmt.Println("The swarm was already handed over, skipping.")
		return nil
	}
	if _, err := run.Run([]string{"docker", "node", "promote", targetID}, systemDocker); err != nil {
		return err
	}
	if _, err := run.Run(RemoteShell(target,
		"for attempt in $(seq 1 60); do [ \"$(docker info --format '{{.Swarm.ControlAvailable}}')\" = true ] && exit 0; sleep 2; done; echo 'The new server never became a manager.' >&2; exit 1",
	), Opts{}); err != nil {
		return err
	}
	if localID != "" {
		if _, err := run.Run(RemoteCommand(target, "docker", "node", "demote", localID), Opts{}); err != nil {
			return err
		}
	}
	return run.WriteFile(marker, "")
}
