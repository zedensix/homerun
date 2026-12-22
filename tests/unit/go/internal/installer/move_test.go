package installer_test

import (
	"os"
	"slices"
	"strings"
	"testing"

	"github.com/zedensix/homerun/internal/installer"
)

func TestRemoteCommandQuotesEveryArgument(t *testing.T) {
	got := installer.RemoteCommand("root@203.0.113.7", "docker", "volume", "create", "--label", "note=it's here")
	if got[0] != "ssh" || !slices.Contains(got, "BatchMode=yes") || !slices.Contains(got, "root@203.0.113.7") {
		t.Fatalf("not an ssh call that can't prompt: %v", got)
	}
	want := `'docker' 'volume' 'create' '--label' 'note=it'\''s here'`
	if got[len(got)-1] != want {
		t.Errorf("\n want %s\n  got %s", want, got[len(got)-1])
	}
}

func TestVolumeSyncScriptMirrorsOverSSH(t *testing.T) {
	script := installer.VolumeSyncScript("/var/lib/docker/volumes/pg/_data", "/srv/docker/volumes/pg/_data/", "root@vps", false)
	if !strings.HasPrefix(script, "set -euo pipefail\n") || strings.Contains(script, "24") {
		t.Error("a half-failed copy must not look like success")
	}
	if live := installer.VolumeSyncScript("/a", "/b", "root@vps", true); !strings.HasSuffix(live, "'root@vps:/b/' || [ $? -eq 24 ]") {
		t.Errorf("files vanishing while the volume is in use are fine on the live pass:\n%s", live)
	}
	for _, want := range []string{"rsync -aHs --numeric-ids --delete --modify-window=-1", "BatchMode=yes", "'/var/lib/docker/volumes/pg/_data/' 'root@vps:/srv/docker/volumes/pg/_data/'"} {
		if !strings.Contains(script, want) {
			t.Errorf("missing %q in:\n%s", want, script)
		}
	}
}

func TestPathSyncScriptKeepsAbsolutePaths(t *testing.T) {
	script := installer.PathSyncScript([]string{"/srv/app data", "/opt/config.yml"}, "root@vps", false)
	if !strings.Contains(script, "--delete --modify-window=-1 -e ") || !strings.Contains(script, "--relative '/srv/app data' '/opt/config.yml' 'root@vps:/'") {
		t.Errorf("the paths should land at the same absolute place:\n%s", script)
	}
	if live := installer.PathSyncScript([]string{"/srv"}, "root@vps", true); !strings.HasSuffix(live, " || [ $? -eq 24 ]") {
		t.Errorf("files vanishing while in use are fine on the live pass:\n%s", live)
	}
}

func TestPublishedPorts(t *testing.T) {
	got := installer.PublishedPorts([]string{
		"0.0.0.0|443|443/tcp", "|80|80/tcp", "0.0.0.0|80|80/tcp", "127.0.0.1|3000|3000/tcp",
		"::1|3001|3000/tcp", "0.0.0.0|51820|51820/udp", "0.0.0.0||8080/tcp", "", "garbage",
	})
	want := []installer.PublishedPort{{Port: "80", Protocol: "tcp"}, {Port: "443", Protocol: "tcp"}, {Port: "51820", Protocol: "udp"}}
	if !slices.Equal(got, want) {
		t.Errorf("want %v, got %v", want, got)
	}
}

func TestForwardConfig(t *testing.T) {
	config := installer.ForwardConfig("203.0.113.7", []installer.PublishedPort{{Port: "443", Protocol: "tcp"}, {Port: "51820", Protocol: "udp"}})
	for _, want := range []string{"stream {", "listen 443; proxy_pass 203.0.113.7:443;", "listen 51820 udp; proxy_pass 203.0.113.7:51820;"} {
		if !strings.Contains(config, want) {
			t.Errorf("missing %q in:\n%s", want, config)
		}
	}
	if !strings.Contains(installer.ForwardConfig("2001:db8::7", []installer.PublishedPort{{Port: "80", Protocol: "tcp"}}), "proxy_pass [2001:db8::7]:80;") {
		t.Error("an IPv6 upstream needs brackets")
	}
}

func TestMovableBindPaths(t *testing.T) {
	got := installer.MovableBindPaths([]string{
		"/srv/b", "", "/srv/a", "/srv/b", "/var/run/docker.sock", "/run/user/1000",
		"/proc/cpuinfo", "/sys", "/dev/dri", "/", "  /opt/x  ",
	})
	if strings.Join(got, ",") != "/opt/x,/srv/a,/srv/b" {
		t.Errorf("only real data paths should be copied, once each and sorted, got %v", got)
	}
}

func TestReleaseArch(t *testing.T) {
	for uname, want := range map[string]string{"x86_64\n": "amd64", "amd64": "amd64", "aarch64": "arm64", "arm64": "arm64"} {
		if got, err := installer.ReleaseArch(uname); err != nil || got != want {
			t.Errorf("%q: want %q, got %q (%v)", uname, want, got, err)
		}
	}
	if _, err := installer.ReleaseArch("riscv64"); err == nil {
		t.Error("an architecture with no release binary should be refused")
	}
}

func TestMoveHost(t *testing.T) {
	if host, err := installer.MoveHost("https://new.example.com/", "HOMERUN_HOST=old.example.com\n"); err != nil || host != "new.example.com" {
		t.Errorf("--domain= should win, normalised, got %q (%v)", host, err)
	}
	if host, err := installer.MoveHost("", "HOMERUN_HOST=homerun.example.com\n"); err != nil || host != "homerun.example.com" {
		t.Errorf("a domain should follow the instance, got %q (%v)", host, err)
	}
	if _, err := installer.MoveHost("", "HOMERUN_HOST=192.168.1.20\n"); err == nil || !strings.Contains(err.Error(), "--domain=") {
		t.Errorf("an IP stays with the old server, so --domain= is needed, got %v", err)
	}
	if _, err := installer.MoveHost("", ""); err == nil {
		t.Error("no address at all should be refused")
	}
}

func TestRemoteInstallArgs(t *testing.T) {
	got := strings.Join(installer.RemoteInstallArgs(
		"/usr/local/bin/homerun-installer", "hr.example.com", "homerun",
		"HOMERUN_IMAGE=docker.io/zedensix/homerun\nHOMERUN_VERSION=v1.2.3\n",
	), " ")
	want := "/usr/local/bin/homerun-installer --mode=full --yes --user=homerun --domain=hr.example.com --version=v1.2.3"
	if got != want {
		t.Errorf("\n want %q\n  got %q", want, got)
	}

	custom := installer.RemoteInstallArgs("bin", "h", "u", "HOMERUN_IMAGE=registry.local/homerun\nHOMERUN_VERSION=dev\n")
	if !slices.Contains(custom, "--image=registry.local/homerun:dev") {
		t.Errorf("a custom image should follow the instance, got %v", custom)
	}
	if !slices.Contains(installer.RemoteInstallArgs("bin", "h", "u", ""), "--version=latest") {
		t.Error("no version in .env means latest, like the compose file's default")
	}
}

func TestMoveRequiresAnExistingRootfulInstall(t *testing.T) {
	home := withHomeRoot(t, "homerun")
	_, err := installer.Move(installer.MoveParams{Run: newFakeRunner(), Target: "root@vps", Username: "homerun"})
	if err == nil || !strings.Contains(err.Error(), "nothing to move") {
		t.Errorf("a host with no --mode=full install should say so, got %v", err)
	}

	writeInstall(t, home+"/homerun", "HOMERUN_HOST=hr.example.com\nHOMERUN_DOCKER_SOCKET=/run/user/1000/docker.sock\n")
	_, err = installer.Move(installer.MoveParams{Run: newFakeRunner(), Target: "root@vps", Username: "homerun"})
	if err == nil || !strings.Contains(err.Error(), "--migrate-to-rootful") {
		t.Errorf("a rootless install should be pointed at --migrate-to-rootful, got %v", err)
	}
}

func TestMoveRefusesATargetThatIsNotRoot(t *testing.T) {
	home := withHomeRoot(t, "homerun")
	writeInstall(t, home+"/homerun", "HOMERUN_HOST=hr.example.com\n")
	run := newFakeRunner().answers("id -u; uname -m", "1000\nx86_64\n")
	_, err := installer.Move(installer.MoveParams{Run: run, Target: "deploy@vps", Username: "homerun"})
	if err == nil || !strings.Contains(err.Error(), "root") {
		t.Errorf("a non-root login should be refused, got %v", err)
	}
	if run.ran("docker compose") {
		t.Error("nothing should be stopped here before the new server checks out")
	}
}

func TestMoveFullRun(t *testing.T) {
	home := withHomeRoot(t, "homerun")
	composeDir := home + "/homerun"
	writeInstall(t, composeDir, "HOMERUN_HOST=hr.example.com\nHOMERUN_VERSION=v1.2.3\nPOSTGRES_USER=admin\n")
	if err := os.WriteFile(composeDir+"/compose.swarm.yaml", []byte("services: {}\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	data := t.TempDir()
	arch, err := installer.Arch()
	if err != nil {
		t.Fatal(err)
	}
	uname := map[string]string{"amd64": "x86_64", "arm64": "aarch64"}[arch]

	run := newFakeRunner().
		answers("id -u; uname -m", "0\n"+uname+"\n").
		answers("docker ps -aq --filter label=homerun.managed=true", "c1\nc2\n").
		answers("docker service ls -q --filter label=homerun.managed=true", "s1\n").
		answers("docker ps -aq --filter label=homerun.infra", "mirror\n").
		answers("docker ps -q --filter label=com.docker.compose.project=homerun", "traefik\n").
		answers("{{.Source}}", data+"\n/var/run/docker.sock\n/does/not/exist\n").
		answers("ContainerSpec.Mounts", data+"\n").
		answers("PortBindings", "0.0.0.0|80|80/tcp\n0.0.0.0|443|443/tcp\n127.0.0.1|3000|3000/tcp\n").
		answers("Endpoint.Ports", "8080/tcp\n").
		answers("ssh -G", "user root\nhostname 203.0.113.7\nport 22\n").
		answers("docker node ls", "n1\nn2\nn3\n").
		answers("docker volume ls", "homerun_postgres-data\nnfs-media\n"+strings.Repeat("f", 64)+"\n").
		answers("docker volume inspect homerun_postgres-data nfs-media", `[{"Driver":"local","Labels":{"com.docker.compose.project":"homerun"},"Name":"homerun_postgres-data","Options":null},{"Driver":"local","Labels":null,"Name":"nfs-media","Options":{"device":":/exports/media","type":"nfs"}}]`).
		answers("{{.Mountpoint}} homerun_postgres-data", "/var/lib/docker/volumes/homerun_postgres-data/_data\n").
		answers("'{{.Mountpoint}}' 'homerun_postgres-data'", "/srv/docker/volumes/homerun_postgres-data/_data\n")

	report, err := installer.Move(installer.MoveParams{Run: run, Target: "root@vps", Username: "homerun"})
	if err != nil {
		t.Fatal(err)
	}
	if report.Host != "hr.example.com" || report.OtherNodes != 2 {
		t.Errorf("unexpected report: %+v", report)
	}
	if strings.Join(report.ExternalVolumes, ",") != "nfs-media (:/exports/media)" {
		t.Errorf("a volume held outside Docker should be reported, got %v", report.ExternalVolumes)
	}
	if !slices.Equal(report.ForwardedPorts, []installer.PublishedPort{{Port: "80", Protocol: "tcp"}, {Port: "443", Protocol: "tcp"}}) {
		t.Errorf("only the publicly published ports should be forwarded, got %v", report.ForwardedPorts)
	}
	if !slices.Equal(report.SwarmPorts, []string{"8080/tcp"}) {
		t.Errorf("routing-mesh ports should be reported, got %v", report.SwarmPorts)
	}

	commands := run.commands()
	matching := func(substr string) []int {
		t.Helper()
		found := []int{}
		for index, command := range commands {
			if strings.Contains(command, substr) {
				found = append(found, index)
			}
		}
		if len(found) == 0 {
			t.Fatalf("no command matching %q in:\n%s", substr, strings.Join(commands, "\n"))
		}
		return found
	}
	volumeSync := "'/var/lib/docker/volumes/homerun_postgres-data/_data/' 'root@vps:/srv/docker/volumes/homerun_postgres-data/_data/'"
	pathSync := "--relative '" + data + "' 'root@vps:/'"
	settings := "tar -C '" + composeDir + "' -cf - .env homerun.yaml"
	for _, substr := range []string{volumeSync, pathSync, settings} {
		if passes := matching(substr); len(passes) != 2 {
			t.Errorf("%q should run once live and once stopped, ran %d times", substr, len(passes))
		}
	}
	first := func(substr string) int { return matching(substr)[0] }
	last := func(substr string) int { found := matching(substr); return found[len(found)-1] }
	ordered := []int{
		first("get.docker.com"),
		first("command -v rsync"),
		first(settings),
		first("docker volume inspect 'homerun_postgres-data' >/dev/null 2>&1 || 'docker' 'volume' 'create' '--driver' 'local' '--label' 'com.docker.compose.project=homerun' 'homerun_postgres-data'"),
		first(volumeSync),
		first(pathSync),
		first("pending_service_redeploy = true"),
		first("compose.swarm.yaml stop"),
		first("docker service scale --detach s1=0"),
		first("docker update --restart no c1 c2"),
		first("docker stop c1 c2"),
		first("docker stop mirror"),
		last(settings),
		last(volumeSync),
		last(pathSync),
		first("homerun-installer.download"),
		first("'--mode=full' '--yes' '--user=homerun' '--domain=hr.example.com' '--version=v1.2.3'"),
		first("The app never answered"),
		first("docker rm -f homerun-move-forward"),
		first("nginx:alpine"),
	}
	for index := 1; index < len(ordered); index++ {
		if ordered[index-1] > ordered[index] {
			t.Errorf("step %d should run before step %d:\n%s\n%s", index-1, index, commands[ordered[index-1]], commands[ordered[index]])
		}
	}
	if call := run.callFor(t, "pending_service_redeploy"); !slices.Contains(call.Cmd, "admin") {
		t.Errorf("the SQL should run as .env's POSTGRES_USER, got %v", call.Cmd)
	}
	forward := commands[first("nginx:alpine")]
	if !strings.Contains(forward, "listen 443; proxy_pass 203.0.113.7:443;") || strings.Contains(forward, "3000") || !strings.Contains(forward, "--network host") {
		t.Errorf("the forward should pass the public ports to the resolved address:\n%s", forward)
	}
	if run.ran("docker volume rm") {
		t.Error("a volume already mirrored there must be kept, not recreated")
	}
	if run.ran("volumes/nfs-media") {
		t.Error("a volume held outside Docker has nothing to mirror")
	}
	if !run.ran("'nfs-media'") {
		t.Error("a volume held outside Docker should still be created there")
	}
	if run.ran("docker.sock'") || run.ran("does/not/exist") {
		t.Error("only existing data paths should be copied")
	}
}

func TestMoveSyncOnlyKeepsHomerunRunning(t *testing.T) {
	home := withHomeRoot(t, "homerun")
	composeDir := home + "/homerun"
	writeInstall(t, composeDir, "HOMERUN_HOST=hr.example.com\n")
	run := newFakeRunner().
		answers("id -u; uname -m", "0\nx86_64\n").
		answers("docker volume ls", "app-data\n").
		answers("docker volume inspect app-data", `[{"Driver":"local","Name":"app-data"}]`)

	report, err := installer.Move(installer.MoveParams{Run: run, SyncOnly: true, Target: "root@vps", Username: "homerun"})
	if err != nil {
		t.Fatal(err)
	}
	if !report.SyncOnly || !run.ran("volumes/app-data/_data/' 'root@vps:") {
		t.Errorf("the data should be mirrored:\n%s", strings.Join(run.commands(), "\n"))
	}
	for _, forbidden := range []string{"pending_service_redeploy", " stop", "docker service scale", "homerun-installer", "nginx:alpine"} {
		if run.ran(forbidden) {
			t.Errorf("a sync-only run must leave Homerun alone, but ran %q", forbidden)
		}
	}

	stateDir := composeDir + "/.move/root@vps"
	if err := os.MkdirAll(stateDir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(stateDir+"/stopped", nil, 0o644); err != nil {
		t.Fatal(err)
	}
	_, err = installer.Move(installer.MoveParams{Run: newFakeRunner(), SyncOnly: true, Target: "root@vps", Username: "homerun"})
	if err == nil || !strings.Contains(err.Error(), "without --sync-only") {
		t.Errorf("a move already past the stop should be finished, not synced, got %v", err)
	}
}

func TestMoveRerunSkipsWhatFinished(t *testing.T) {
	home := withHomeRoot(t, "homerun")
	composeDir := home + "/homerun"
	writeInstall(t, composeDir, "HOMERUN_HOST=hr.example.com\n")
	stateDir := composeDir + "/.move/root@vps"
	if err := os.MkdirAll(stateDir, 0o755); err != nil {
		t.Fatal(err)
	}
	for name, content := range map[string]string{
		"stopped":           "",
		"redeploy-queued":   "",
		"bind-paths.json":   `["/srv/data"]`,
		"bind-paths.synced": "",
		"ports.json":        `{"containers":[{"port":"443","protocol":"tcp"}],"swarm":[]}`,
		"volumes.json":      `[{"Driver":"local","Name":"done"},{"Driver":"local","Name":"pending"}]`,
		"done.synced":       "",
	} {
		if err := os.WriteFile(stateDir+"/"+name, []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	run := newFakeRunner().answers("id -u; uname -m", "0\nx86_64\n")

	report, err := installer.Move(installer.MoveParams{Run: run, Target: "root@vps", Username: "homerun"})
	if err != nil {
		t.Fatal(err)
	}
	if run.ran("pending_service_redeploy") || run.ran("compose.yaml stop") {
		t.Error("what already happened before the stop shouldn't happen again")
	}
	if run.ran("volumes/done/") || !run.ran("volumes/pending/") {
		t.Errorf("only the unfinished volume should be sent again:\n%s", strings.Join(run.commands(), "\n"))
	}
	if run.ran("'/srv/data'") {
		t.Error("finished bind paths shouldn't be sent again")
	}
	if run.ran("docker volume ls") || run.ran("PortBindings") {
		t.Error("what was recorded before the stop should be reused")
	}
	if len(report.ForwardedPorts) != 1 || !run.ran("listen 443; proxy_pass vps:443;") {
		t.Errorf("the recorded ports should be forwarded, got %v", report.ForwardedPorts)
	}
}

func TestParseArgsMoveTo(t *testing.T) {
	opts, _, err := installer.ParseArgs([]string{"--move-to=root@vps", "--domain=hr.example.com"})
	if err != nil || opts.MoveTo != "root@vps" || opts.Mode != installer.ModeFull {
		t.Errorf("--move-to should parse and imply full mode, got %+v (%v)", opts, err)
	}
	if invalid := installer.Validate(opts); invalid != "" {
		t.Errorf("a plain move should be valid, got %q", invalid)
	}
	opts, _, _ = installer.ParseArgs([]string{"--move-to=root@vps", "--sync-only"})
	if !opts.SyncOnly || installer.Validate(opts) != "" {
		t.Errorf("--sync-only should go with --move-to, got %+v", opts)
	}
	opts, _, _ = installer.ParseArgs([]string{"--sync-only"})
	if installer.Validate(opts) == "" {
		t.Error("--sync-only without --move-to should be refused")
	}
	for _, extra := range []string{"--migrate-to-rootful", "--docker=rootless", "--http-port=8080", "--image=x"} {
		opts, _, _ := installer.ParseArgs([]string{"--move-to=root@vps", extra})
		if installer.Validate(opts) == "" {
			t.Errorf("--move-to with %s should be refused", extra)
		}
	}
}

// writeInstall lays down the files a --mode=full install leaves in composeDir.
func writeInstall(t *testing.T, composeDir, env string) {
	t.Helper()
	for name, content := range map[string]string{
		"compose.yaml": "services: {}\n",
		"homerun.yaml": "baseDomain: hr.example.com\n",
		".env":         env,
	} {
		if err := os.WriteFile(composeDir+"/"+name, []byte(content), 0o600); err != nil {
			t.Fatal(err)
		}
	}
}
