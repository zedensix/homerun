package nodemigrate_test

import (
	"context"
	"slices"
	"strings"
	"testing"

	"github.com/moby/moby/api/types/mount"
	"github.com/moby/moby/api/types/swarm"

	"github.com/zedensix/homerun/internal/dockerapi"
	"github.com/zedensix/homerun/internal/jobs"
	"github.com/zedensix/homerun/internal/jobs/nodemigrate"
)

type fakeEngine struct {
	calls    []string
	created  map[string]swarm.ServiceSpec
	failName string
}

func newFakeEngine() *fakeEngine {
	return &fakeEngine{created: map[string]swarm.ServiceSpec{}}
}

func (f *fakeEngine) CountRunningSwarmTasks(_ context.Context, id string) (int, error) {
	f.calls = append(f.calls, "count "+id)
	return 0, nil
}

func (f *fakeEngine) CreateSwarmService(_ context.Context, spec swarm.ServiceSpec, _ *dockerapi.AuthConfig) (string, error) {
	f.calls = append(f.calls, "create "+spec.Name)
	f.created[spec.Name] = spec
	return spec.Name, nil
}

func (f *fakeEngine) ListSwarmTasks(_ context.Context, id string, _ bool) ([]dockerapi.SwarmTask, error) {
	task := dockerapi.SwarmTask{ID: id + "-task"}
	task.Status.State = "complete"
	if f.failName != "" && strings.HasPrefix(id, f.failName) && strings.HasSuffix(id, "-send") {
		task.Status.State = "failed"
		task.Status.ContainerStatus = &struct {
			ContainerID string `json:"ContainerID"`
			ExitCode    int    `json:"ExitCode"`
		}{ExitCode: 23}
	}
	return []dockerapi.SwarmTask{task}, nil
}

func (f *fakeEngine) RemoveSwarmService(_ context.Context, id string) error {
	f.calls = append(f.calls, "remove "+id)
	return nil
}

func (f *fakeEngine) ScaleSwarmService(_ context.Context, id string, replicas int) error {
	f.calls = append(f.calls, "scale "+id+" "+string(rune('0'+replicas)))
	return nil
}

func (f *fakeEngine) SwarmTaskLogsTail(_ context.Context, id string, _ int) (string, error) {
	return "logs of " + id, nil
}

func migrationSpec() nodemigrate.Spec {
	return nodemigrate.Spec{
		Image:          "alpine:3",
		Mounts:         []nodemigrate.Mount{{Kind: "volume", Labels: map[string]string{"a": "b"}, Source: "app-data"}, {Kind: "bind", Source: "/srv/app files"}},
		Network:        "homerun-swarm",
		Replicas:       2,
		Secret:         "s3cret",
		ServiceName:    "App",
		SourceNodeID:   "old",
		SwarmServiceID: "svc",
		TargetNodeID:   "new",
	}
}

func TestMigrateCopiesLiveThenStoppedAndLeavesTheServiceDown(t *testing.T) {
	engine := newFakeEngine()
	job, lines, err := jobs.Recorder("node_migration", nil)
	if err != nil {
		t.Fatal(err)
	}
	result, err := nodemigrate.Migrate(context.Background(), engine, job, migrationSpec())
	if err != nil {
		t.Fatal(err)
	}
	if result["mounts"] != 2 {
		t.Errorf("unexpected result %v", result)
	}
	receiver := nodemigrate.ReceiverName(job.ID, 0)
	creates := 0
	scaleAt := slices.Index(engine.calls, "scale svc 0")
	for index, call := range engine.calls {
		if strings.HasPrefix(call, "create ") {
			creates++
			if creates == 5 && index < scaleAt {
				t.Error("the final pass should run after the stop")
			}
		}
	}
	if creates != 8 || scaleAt < 0 {
		t.Errorf("each mount needs a receiver and a sender per pass, around one stop:\n%s", strings.Join(engine.calls, "\n"))
	}
	if !slices.Contains(engine.calls, "remove "+receiver) || !slices.Contains(engine.calls, "remove "+receiver+"-send") {
		t.Error("the temporary services must be removed")
	}
	if slices.Contains(engine.calls, "scale svc 2") {
		t.Error("a successful migration leaves the service stopped for the redeploy")
	}
	if !strings.Contains(strings.Join(lines(), "\n"), "Every mount is on the target node.") {
		t.Errorf("unexpected log:\n%s", strings.Join(lines(), "\n"))
	}
}

func TestMigrateStartsTheServiceAgainWhenTheFinalCopyFails(t *testing.T) {
	engine := newFakeEngine()
	job, _, err := jobs.Recorder("node_migration", nil)
	if err != nil {
		t.Fatal(err)
	}
	spec := migrationSpec()
	spec.Mounts = spec.Mounts[:1]
	failing := &failAfterStop{fakeEngine: engine}
	_, err = nodemigrate.Migrate(context.Background(), failing, job, spec)
	if err == nil || !strings.Contains(err.Error(), "rsync exit code 23") || !strings.Contains(err.Error(), "logs of") {
		t.Fatalf("the failure should carry rsync's code and logs, got %v", err)
	}
	if !slices.Contains(engine.calls, "scale svc 2") {
		t.Errorf("the service should be started again where it was:\n%s", strings.Join(engine.calls, "\n"))
	}
}

type failAfterStop struct {
	*fakeEngine
}

func (f *failAfterStop) ScaleSwarmService(ctx context.Context, id string, replicas int) error {
	if replicas == 0 {
		f.failName = "homerun-migrate-"
	}
	return f.fakeEngine.ScaleSwarmService(ctx, id, replicas)
}

func TestMigrateWithoutMountsCopiesNothing(t *testing.T) {
	engine := newFakeEngine()
	job, _, _ := jobs.Recorder("node_migration", nil)
	spec := migrationSpec()
	spec.Mounts = nil
	if _, err := nodemigrate.Migrate(context.Background(), engine, job, spec); err != nil {
		t.Fatal(err)
	}
	if len(engine.calls) != 0 {
		t.Errorf("nothing to copy means nothing to stop: %v", engine.calls)
	}
}

func TestReceiverAndSenderSpecs(t *testing.T) {
	spec := migrationSpec()
	receiver := nodemigrate.ReceiverSpec(spec, spec.Mounts[0], "recv")
	container := receiver.TaskTemplate.ContainerSpec
	if receiver.TaskTemplate.Placement.Constraints[0] != "node.id==new" || receiver.TaskTemplate.Networks[0].Target != "homerun-swarm" {
		t.Errorf("the receiver belongs on the target node, on the overlay: %+v", receiver.TaskTemplate)
	}
	if container.Mounts[0].Type != mount.TypeVolume || container.Mounts[0].Source != "app-data" || container.Mounts[0].VolumeOptions.Labels["a"] != "b" {
		t.Errorf("the volume should be created there with its labels: %+v", container.Mounts[0])
	}
	if !slices.Contains(container.Env, "RSYNC_PASSWORD=s3cret") || !strings.Contains(container.Command[2], "auth users = homerun") {
		t.Error("only a client with the secret may write")
	}
	if !strings.Contains(container.Command[2], "munge symlinks = no") {
		t.Error("symlinks must land as they are, not rewritten under /rsyncd-munged/")
	}
	if receiver.TaskTemplate.RestartPolicy.Condition != swarm.RestartPolicyConditionNone || receiver.Labels[nodemigrate.MigrationLabel] != "true" {
		t.Error("a copy runs once and is labelled")
	}

	sender := nodemigrate.SenderSpec(spec, spec.Mounts[1], "recv")
	script := sender.TaskTemplate.ContainerSpec.Command[2]
	if sender.TaskTemplate.Placement.Constraints[0] != "node.id==old" || !sender.TaskTemplate.ContainerSpec.Mounts[0].ReadOnly {
		t.Error("the sender reads the source node, read-only")
	}
	for _, want := range []string{"'--delete' '--modify-window=-1' '--relative' '/host/./srv/app files' 'rsync://homerun@recv/data/'", "0|24) exit 0"} {
		if !strings.Contains(script, want) {
			t.Errorf("missing %q in:\n%s", want, script)
		}
	}
}
