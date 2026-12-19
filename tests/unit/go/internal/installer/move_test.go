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

func TestVolumeTransferScriptStreamsOverSSH(t *testing.T) {
	script := installer.VolumeTransferScript("homerun_postgres-data", "root@vps")
	if !strings.HasPrefix(script, "set -euo pipefail\n") {
		t.Error("a half-failed pipe must not look like success")
	}
	if !strings.Contains(script, "docker run --rm -v homerun_postgres-data:/from:ro alpine:3 tar") {
		t.Errorf("the source side is wrong:\n%s", script)
	}
	if !strings.Contains(script, "'root@vps' 'docker run --rm -i -v homerun_postgres-data:/to alpine:3 tar -C /to --numeric-owner -xf -'") {
		t.Errorf("the destination side is wrong:\n%s", script)
	}
	if strings.Count(script, "--numeric-owner") != 2 {
		t.Error("ownership has to be carried numerically on both sides")
	}
}

func TestPathTransferScriptKeepsAbsolutePaths(t *testing.T) {
	script := installer.PathTransferScript([]string{"/srv/app data", "/opt/config.yml"}, "root@vps")
	if !strings.Contains(script, "tar -C / --numeric-owner -cf - 'srv/app data' 'opt/config.yml' |") {
		t.Errorf("the source side is wrong:\n%s", script)
	}
	if !strings.Contains(script, "'tar -C / --numeric-owner -xpf -'") {
		t.Errorf("the destination side is wrong:\n%s", script)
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
		answers("docker inspect --format", data+"\n/var/run/docker.sock\n/does/not/exist\n").
		answers("service inspect --format", data+"\n").
		answers("docker node ls", "n1\nn2\nn3\n").
		answers("docker volume ls", "homerun_postgres-data\nnfs-media\n"+strings.Repeat("f", 64)+"\n").
		answers("docker volume inspect", `[{"Driver":"local","Labels":{"com.docker.compose.project":"homerun"},"Name":"homerun_postgres-data","Options":null},{"Driver":"local","Labels":null,"Name":"nfs-media","Options":{"device":":/exports/media","type":"nfs"}}]`)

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

	commands := run.commands()
	position := func(substr string) int {
		t.Helper()
		for index, command := range commands {
			if strings.Contains(command, substr) {
				return index
			}
		}
		t.Fatalf("no command matching %q in:\n%s", substr, strings.Join(commands, "\n"))
		return -1
	}
	ordered := []string{
		"get.docker.com",
		"pending_service_redeploy = true",
		"compose.swarm.yaml stop",
		"docker service scale --detach s1=0",
		"docker update --restart no c1 c2",
		"docker stop c1 c2",
		"docker stop mirror",
		"tar -C '" + composeDir + "' -cf - .env homerun.yaml",
		"'docker' 'volume' 'create' '--driver' 'local' '--label' 'com.docker.compose.project=homerun' 'homerun_postgres-data'",
		"docker run --rm -v homerun_postgres-data:/from:ro",
		"--numeric-owner -cf - '" + strings.TrimPrefix(data, "/") + "' |",
		"homerun-installer.download",
		"'--mode=full' '--yes' '--user=homerun' '--domain=hr.example.com' '--version=v1.2.3'",
		"The app never answered",
	}
	for index := 1; index < len(ordered); index++ {
		if position(ordered[index-1]) > position(ordered[index]) {
			t.Errorf("%q should run before %q", ordered[index-1], ordered[index])
		}
	}
	if call := run.callFor(t, "pending_service_redeploy"); !slices.Contains(call.Cmd, "admin") {
		t.Errorf("the SQL should run as .env's POSTGRES_USER, got %v", call.Cmd)
	}
	if run.ran("docker run --rm -v nfs-media") {
		t.Error("a volume held outside Docker has nothing to stream")
	}
	if !run.ran("'nfs-media'") {
		t.Error("a volume held outside Docker should still be recreated there")
	}
	if run.ran("docker.sock' |") || run.ran("does/not/exist") {
		t.Error("only existing data paths should be copied")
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
		"redeploy-queued":   "",
		"bind-paths.json":   `["/srv/data"]`,
		"bind-paths.copied": "",
		"volumes.json":      `[{"Driver":"local","Name":"done"},{"Driver":"local","Name":"pending"}]`,
		"done.copied":       "",
	} {
		if err := os.WriteFile(stateDir+"/"+name, []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	run := newFakeRunner().answers("id -u; uname -m", "0\nx86_64\n")

	if _, err := installer.Move(installer.MoveParams{Run: run, Target: "root@vps", Username: "homerun"}); err != nil {
		t.Fatal(err)
	}
	if run.ran("pending_service_redeploy") {
		t.Error("the redeploy should be queued only once")
	}
	if run.ran("-v done:/from") || !run.ran("-v pending:/from") {
		t.Errorf("only the unfinished volume should be copied again:\n%s", strings.Join(run.commands(), "\n"))
	}
	if run.ran("'srv/data'") {
		t.Error("finished bind paths shouldn't be copied again")
	}
	if run.ran("docker volume ls") {
		t.Error("the recorded volume list should be reused")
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
