package installer_test

import (
	"os"
	"slices"
	"strings"
	"testing"

	"github.com/zedensix/homerun/internal/installer"
)

func TestParseSwarmState(t *testing.T) {
	state := installer.ParseSwarmState("active\nabc123\ntrue\n10.0.0.2\n")
	if state.State != "active" || state.NodeID != "abc123" || !state.ControlAvailable || state.NodeAddr != "10.0.0.2" {
		t.Errorf("unexpected state %+v", state)
	}
	if installer.ParseSwarmState("inactive\n\nfalse\n").ControlAvailable {
		t.Error("a host outside any swarm isn't a manager")
	}
}

func TestJoinAsNodeJoinsAsAWorkerWithoutStoppingAnything(t *testing.T) {
	home := withHomeRoot(t, "homerun")
	writeInstall(t, home+"/homerun", "HOMERUN_HOST=hr.example.com\n")
	run := newFakeRunner().
		answers("id -u; uname -m", "0\nx86_64\n").
		answers("docker info --format", "active\nmanager1\ntrue\n10.0.0.2\n").
		answers("'docker' 'info' '--format'", "inactive\n\nfalse\n\n").
		answers("join-token -q worker", "SWMTKN-1-xyz\n").
		answers("route get", "10.0.0.9\n")

	if _, err := installer.JoinAsNode(installer.JoinParams{Run: run, Target: "root@vps", Username: "homerun"}); err != nil {
		t.Fatal(err)
	}
	if !run.ran("'docker' 'swarm' 'join' '--token' 'SWMTKN-1-xyz' '--advertise-addr' '10.0.0.9' '10.0.0.2:2377'") {
		t.Errorf("the target should join this swarm as a worker:\n%s", strings.Join(run.commands(), "\n"))
	}
	if !run.ran("-cf - .env homerun.yaml") {
		t.Error("the settings should be copied ahead")
	}
	for _, forbidden := range []string{" down", " stop", "service scale", "promote"} {
		if run.ran(forbidden) {
			t.Errorf("joining must leave Homerun running, but ran %q", forbidden)
		}
	}
}

func TestJoinAsNodePinsEveryServiceHereBeforeJoining(t *testing.T) {
	home := withHomeRoot(t, "homerun")
	writeInstall(t, home+"/homerun", "HOMERUN_HOST=hr.example.com\n")
	run := newFakeRunner().
		answers("id -u; uname -m", "0\nx86_64\n").
		answers("docker info --format", "active\nmanager1\ntrue\n10.0.0.2\n").
		answers("'docker' 'info' '--format'", "inactive\n\nfalse\n\n").
		answers("join-token -q worker", "SWMTKN-1-xyz\n").
		answers("route get", "10.0.0.9\n").
		answers("-qAt", "svc-floating\nsvc-pinned\n").
		answers("Constraints}} svc-pinned", `["node.labels.homerun.node==manager1"]`+"\n")

	if _, err := installer.JoinAsNode(installer.JoinParams{Run: run, Target: "root@vps", Username: "homerun"}); err != nil {
		t.Fatal(err)
	}
	commands := run.commands()
	index := func(substr string) int {
		return slices.IndexFunc(commands, func(command string) bool { return strings.Contains(command, substr) })
	}
	label := index("docker node update --label-add homerun.node=manager1 manager1")
	update := index("docker service update --detach --constraint-add node.labels.homerun.node==manager1 svc-floating")
	join := index("'docker' 'swarm' 'join'")
	if label == -1 || update == -1 || join == -1 || label > update || update > join {
		t.Errorf("this node should be labelled, then its services pinned, then the target joined:\n%s", strings.Join(commands, "\n"))
	}
	if run.ran("constraint-add node.labels.homerun.node==manager1 svc-pinned") {
		t.Error("a service already pinned here shouldn't restart")
	}
}

func TestPinServicesHereRefusesAnEmptyNodeID(t *testing.T) {
	run := newFakeRunner()
	if err := installer.PinServicesHere(run, "/srv/homerun", ""); err == nil {
		t.Fatal("pinning to an empty node id would leave every service unschedulable")
	}
	if len(run.commands()) != 0 {
		t.Errorf("nothing should run:\n%s", strings.Join(run.commands(), "\n"))
	}
}

func TestPinServicesSQLPinsOnlyUnpinnedSwarmServices(t *testing.T) {
	sql := installer.PinServicesSQL("node'1")
	for _, want := range []string{
		"UPDATE service SET swarm_placement",
		"'homerun.node==node''1'",
		"WHERE swarm_service_id IS NOT NULL AND NOT EXISTS",
		"? 'homerun.node==node''1'",
		"CASE jsonb_typeof(swarm_placement) WHEN 'string' THEN (swarm_placement #>> '{}')::jsonb",
	} {
		if !strings.Contains(sql, want) {
			t.Errorf("the query should contain %q:\n%s", want, sql)
		}
	}
}

func TestJoinAsNodeRefusesAnotherSwarmAndANonManager(t *testing.T) {
	home := withHomeRoot(t, "homerun")
	writeInstall(t, home+"/homerun", "HOMERUN_HOST=hr.example.com\n")
	run := newFakeRunner().
		answers("id -u; uname -m", "0\nx86_64\n").
		answers("docker info --format", "active\nmanager1\ntrue\n10.0.0.2\n").
		answers("'docker' 'info' '--format'", "active\nstranger\nfalse\n\n").
		answers("docker node ls", "manager1\n")
	_, err := installer.JoinAsNode(installer.JoinParams{Run: run, Target: "root@vps", Username: "homerun"})
	if err == nil || !strings.Contains(err.Error(), "another swarm") {
		t.Errorf("a target in another swarm should be refused, got %v", err)
	}

	worker := newFakeRunner().answers("docker info --format", "active\nw1\nfalse\n10.0.0.3\n")
	_, err = installer.JoinAsNode(installer.JoinParams{Run: worker, Target: "root@vps", Username: "homerun"})
	if err == nil || !strings.Contains(err.Error(), "swarm manager") {
		t.Errorf("only a manager can take a node in, got %v", err)
	}
}

func TestPromoteHandsTheSwarmOverWithoutTouchingServices(t *testing.T) {
	home := withHomeRoot(t, "homerun")
	composeDir := home + "/homerun"
	writeInstall(t, composeDir, "HOMERUN_HOST=hr.example.com\nHOMERUN_VERSION=v1.2.3\n")
	if err := os.WriteFile(composeDir+"/compose.swarm.yaml", []byte("services: {}\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	arch, err := installer.Arch()
	if err != nil {
		t.Fatal(err)
	}
	uname := map[string]string{"amd64": "x86_64", "arm64": "aarch64"}[arch]
	run := newFakeRunner().
		answers("id -u; uname -m", "0\n"+uname+"\n").
		answers("docker info --format", "active\nmanager1\ntrue\n10.0.0.2\n").
		answers("'docker' 'info' '--format'", "active\nnode2\nfalse\n10.0.0.9\n").
		answers("docker node ls", "manager1\nnode2\n").
		answers("docker volume ls -q --filter label=com.docker.compose.project=homerun", "homerun_postgres-data\n").
		answers("docker ps -aq --filter label=homerun.core", "newt\n").
		answers("{{range .Mounts}}", "volume homerun-newt-data\nbind /var/run/docker.sock\n").
		answers("docker volume inspect homerun-newt-data homerun_postgres-data", `[{"Driver":"local","Name":"homerun_postgres-data"},{"Driver":"local","Name":"homerun-newt-data"}]`).
		answers("docker ps -q --filter label=com.docker.compose.project=homerun", "traefik\n").
		answers("PortBindings", "0.0.0.0|443|443/tcp\n").
		answers("docker ps --filter label=homerun.managed=true --format", "legacy-app \nhomerun-app.1.abc abc\n").
		answers("ssh -G", "hostname 10.0.0.9\n").
		answers("docker service ls --filter label=homerun.core --format {{.Image}}", "fosrl/newt:latest\n")

	report, err := installer.Promote(installer.PromoteParams{Run: run, Target: "root@vps", Username: "homerun"})
	if err != nil {
		t.Fatal(err)
	}
	commands := run.commands()
	index := func(substr string) int {
		t.Helper()
		for i, command := range commands {
			if strings.Contains(command, substr) {
				return i
			}
		}
		t.Fatalf("no command matching %q in:\n%s", substr, strings.Join(commands, "\n"))
		return -1
	}
	ordered := []string{
		"volumes/homerun_postgres-data/_data/' 'root@vps:",
		"compose.swarm.yaml stop",
		"docker stop newt",
		"docker node promote node2",
		"ControlAvailable}}')\" = true",
		"'docker' 'node' 'demote' 'manager1'",
		"'--mode=full' '--yes'",
		"nginx:alpine",
	}
	for i := 1; i < len(ordered); i++ {
		if index(ordered[i-1]) > index(ordered[i]) {
			t.Errorf("%q should run before %q", ordered[i-1], ordered[i])
		}
	}
	if run.ran("service scale") || run.ran("label=homerun.managed=true --filter") || run.ran("pending_service_redeploy") {
		t.Error("deployed swarm services keep running through a promotion")
	}
	if !run.ran("volumes/homerun-newt-data/_data/") {
		t.Error("a core container's volume belongs to Homerun and moves with it")
	}
	if !report.Tunneled {
		t.Error("a newt core service means Homerun is reached through Pangolin, so DNS stays as it is")
	}
	if strings.Join(report.LeftContainers, ",") != "legacy-app" || len(report.ForwardedPorts) != 1 {
		t.Errorf("unexpected report %+v", report)
	}
}

func TestParseArgsGradualAndPromote(t *testing.T) {
	for _, flag := range []string{"--gradual", "--promote"} {
		opts, _, err := installer.ParseArgs([]string{"--move-to=root@vps", flag})
		if err != nil || installer.Validate(opts) != "" {
			t.Errorf("%s should go with --move-to, got %v %q", flag, err, installer.Validate(opts))
		}
		alone, _, _ := installer.ParseArgs([]string{flag})
		if installer.Validate(alone) == "" {
			t.Errorf("%s without --move-to should be refused", flag)
		}
	}
	both, _, _ := installer.ParseArgs([]string{"--move-to=root@vps", "--gradual", "--promote"})
	if installer.Validate(both) == "" {
		t.Error("--gradual and --promote don't go together")
	}
}
