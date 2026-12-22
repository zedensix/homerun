// Package nodemigrate executes node_migration jobs for the homerun worker:
// copying a swarm service's volumes and bind-mounted host paths from the node
// it runs on to another node of the swarm, first while it keeps running, then
// once more with it scaled to zero, so the app can move it there.
package nodemigrate

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/moby/moby/api/types/mount"
	"github.com/moby/moby/api/types/swarm"

	"github.com/zedensix/homerun/internal/dockerapi"
	"github.com/zedensix/homerun/internal/jobs"
)

// MigrationLabel marks the temporary swarm services a copy runs as.
const MigrationLabel = "homerun.migration"

// Mount is one thing the service keeps data in: a named volume, or a host
// path it bind-mounts.
type Mount struct {
	Kind   string            `json:"kind"`
	Labels map[string]string `json:"labels"`
	Source string            `json:"source"`
}

// Spec is what the app's prepare step resolves for one migration.
type Spec struct {
	Image          string  `json:"image"`
	Mounts         []Mount `json:"mounts"`
	Network        string  `json:"network"`
	Replicas       int     `json:"replicas"`
	Secret         string  `json:"secret"`
	ServiceName    string  `json:"serviceName"`
	SourceNodeID   string  `json:"sourceNodeId"`
	SwarmServiceID string  `json:"swarmServiceId"`
	TargetNodeID   string  `json:"targetNodeId"`
}

// Engine is the part of the Docker client a migration drives.
type Engine interface {
	CountRunningSwarmTasks(ctx context.Context, id string) (int, error)
	CreateSwarmService(ctx context.Context, spec swarm.ServiceSpec, auth *dockerapi.AuthConfig) (string, error)
	ListSwarmTasks(ctx context.Context, serviceID string, runningOnly bool) ([]dockerapi.SwarmTask, error)
	RemoveSwarmService(ctx context.Context, id string) error
	ScaleSwarmService(ctx context.Context, id string, replicas int) error
	SwarmTaskLogsTail(ctx context.Context, id string, tail int) (string, error)
}

// pollInterval is how often a copy's progress is checked.
var pollInterval = 2 * time.Second

// Run copies every mount across while the service runs, scales it to zero,
// copies what changed, and returns {"mounts": n}. The service stays at zero
// on success, for the app's redeploy on the target node to bring back; on a
// failure after the stop, it's scaled back to its replicas where it was.
func Run(ctx context.Context, job jobs.Job) (map[string]any, error) {
	var spec Spec
	if err := job.DecodeSpec(&spec); err != nil {
		return nil, err
	}
	return Migrate(ctx, dockerapi.New(job.DockerSocket), job, spec)
}

// Migrate is Run against engine.
func Migrate(ctx context.Context, engine Engine, job jobs.Job, spec Spec) (map[string]any, error) {
	if len(spec.Mounts) == 0 {
		job.AppendLog(spec.ServiceName + " keeps no data, nothing to copy.")
		return map[string]any{"mounts": 0}, nil
	}
	job.AppendLog(fmt.Sprintf("Copying %d mount(s) of %s while it keeps running...", len(spec.Mounts), spec.ServiceName))
	if err := copyAll(ctx, engine, job, spec, "live"); err != nil {
		return nil, err
	}
	job.AppendLog("Stopping " + spec.ServiceName + " for the final copy...")
	if err := engine.ScaleSwarmService(ctx, spec.SwarmServiceID, 0); err != nil {
		return nil, err
	}
	if err := waitStopped(ctx, engine, spec.SwarmServiceID); err != nil {
		return nil, restore(ctx, engine, job, spec, err)
	}
	if err := copyAll(ctx, engine, job, spec, "final"); err != nil {
		return nil, restore(ctx, engine, job, spec, err)
	}
	job.AppendLog("Every mount is on the target node.")
	return map[string]any{"mounts": len(spec.Mounts)}, nil
}

// restore scales the service back to its replicas after a failed final copy
// and returns cause.
func restore(ctx context.Context, engine Engine, job jobs.Job, spec Spec, cause error) error {
	job.AppendLog(fmt.Sprintf("Starting %s again where it was: %v", spec.ServiceName, cause))
	if err := engine.ScaleSwarmService(context.WithoutCancel(ctx), spec.SwarmServiceID, max(spec.Replicas, 1)); err != nil {
		job.AppendLog("Couldn't start it again: " + err.Error())
	}
	return cause
}

// waitStopped waits until none of the service's tasks runs.
func waitStopped(ctx context.Context, engine Engine, id string) error {
	for {
		running, err := engine.CountRunningSwarmTasks(ctx, id)
		if err != nil {
			return err
		}
		if running == 0 {
			return nil
		}
		if err := sleep(ctx); err != nil {
			return err
		}
	}
}

// copyAll copies every mount once, in order.
func copyAll(ctx context.Context, engine Engine, job jobs.Job, spec Spec, pass string) error {
	for index, item := range spec.Mounts {
		started := time.Now()
		job.AppendLog(fmt.Sprintf("[%s] %s %s...", pass, item.Kind, item.Source))
		if err := copyMount(ctx, engine, job, spec, index, item); err != nil {
			return fmt.Errorf("copying %s %s: %w", item.Kind, item.Source, err)
		}
		job.AppendLog(fmt.Sprintf("[%s] %s %s copied in %s.", pass, item.Kind, item.Source, time.Since(started).Round(time.Second)))
	}
	return nil
}

// copyMount runs a receiver on the target node and a sender on the source
// node, both temporary swarm services on the overlay, and waits for the
// sender to finish.
func copyMount(ctx context.Context, engine Engine, job jobs.Job, spec Spec, index int, item Mount) error {
	name := ReceiverName(job.ID, index)
	cleanup := context.WithoutCancel(ctx)
	receiverID, err := engine.CreateSwarmService(ctx, ReceiverSpec(spec, item, name), nil)
	if err != nil {
		return err
	}
	defer func() { _ = engine.RemoveSwarmService(cleanup, receiverID) }()
	senderID, err := engine.CreateSwarmService(ctx, SenderSpec(spec, item, name), nil)
	if err != nil {
		return err
	}
	defer func() { _ = engine.RemoveSwarmService(cleanup, senderID) }()

	lastReport := time.Now()
	for {
		task, done, err := finishedTask(ctx, engine, senderID)
		if err != nil {
			return err
		}
		if done {
			if task.Status.State == "complete" {
				return nil
			}
			return fmt.Errorf("%s%s", taskFailure(task), taskLogs(ctx, engine, senderID, receiverID))
		}
		if time.Since(lastReport) > time.Minute {
			job.AppendLog("Still copying " + item.Source + "...")
			lastReport = time.Now()
		}
		if err := sleep(ctx); err != nil {
			return err
		}
	}
}

// finishedTask is the service's task once it reached a final state.
func finishedTask(ctx context.Context, engine Engine, id string) (dockerapi.SwarmTask, bool, error) {
	tasks, err := engine.ListSwarmTasks(ctx, id, false)
	if err != nil {
		return dockerapi.SwarmTask{}, false, err
	}
	for _, task := range tasks {
		switch task.Status.State {
		case "complete", "failed", "rejected", "shutdown", "orphaned", "remove":
			return task, true, nil
		}
	}
	return dockerapi.SwarmTask{}, false, nil
}

// taskFailure says why a task ended without completing.
func taskFailure(task dockerapi.SwarmTask) string {
	message := "the copy " + task.Status.State
	if task.Status.ContainerStatus != nil && task.Status.ContainerStatus.ExitCode != 0 {
		message += fmt.Sprintf(" with rsync exit code %d", task.Status.ContainerStatus.ExitCode)
	}
	if task.Status.Err != "" {
		message += ": " + task.Status.Err
	}
	return message
}

// taskLogs is the last lines both sides wrote, for a failure's message.
func taskLogs(ctx context.Context, engine Engine, serviceIDs ...string) string {
	var out strings.Builder
	for _, id := range serviceIDs {
		tasks, err := engine.ListSwarmTasks(ctx, id, false)
		if err != nil || len(tasks) == 0 {
			continue
		}
		logs, err := engine.SwarmTaskLogsTail(ctx, tasks[0].ID, 20)
		if err == nil && strings.TrimSpace(logs) != "" {
			out.WriteString("\n" + strings.TrimSpace(logs))
		}
	}
	return out.String()
}

// sleep waits pollInterval, or returns ctx's error once it's done.
func sleep(ctx context.Context) error {
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-time.After(pollInterval):
		return nil
	}
}

// ReceiverName is the receiver service's name, which the sender reaches it at
// on the overlay.
func ReceiverName(jobID string, index int) string {
	short := strings.ReplaceAll(jobID, "-", "")
	if len(short) > 12 {
		short = short[:12]
	}
	return "homerun-migrate-" + strings.ToLower(short) + "-" + strconv.Itoa(index)
}

// ReceiverSpec is an rsync daemon on the target node, writing into item: the
// volume itself, created there with its labels, or the host's root for a
// bind-mounted path. Only a client knowing spec.Secret may write.
func ReceiverSpec(spec Spec, item Mount, name string) swarm.ServiceSpec {
	modulePath := "/data"
	target := volumeMount(item, "/data", false)
	if item.Kind == "bind" {
		modulePath = "/host"
		target = mount.Mount{Source: "/", Target: "/host", Type: mount.TypeBind}
	}
	script := strings.Join([]string{
		"apk add --no-cache rsync >/dev/null",
		`printf '%s\n' 'uid = root' 'gid = root' 'use chroot = no' 'munge symlinks = no' 'numeric ids = yes' '[data]' "path = $MODULE_PATH" 'read only = no' 'auth users = homerun' 'secrets file = /etc/rsyncd.secrets' > /etc/rsyncd.conf`,
		`printf 'homerun:%s\n' "$RSYNC_PASSWORD" > /etc/rsyncd.secrets`,
		"chmod 600 /etc/rsyncd.secrets",
		"exec rsync --daemon --no-detach --config=/etc/rsyncd.conf --port=873",
	}, " && ")
	return taskSpec(spec, name, spec.TargetNodeID, target, script, []string{"MODULE_PATH=" + modulePath, "RSYNC_PASSWORD=" + spec.Secret})
}

// SenderSpec is an rsync client on the source node mirroring item into the
// receiver named receiver: deletions included, ownership numeric, mtimes to
// the nanosecond, retried while the receiver is still starting. A file that
// vanished mid-copy (a running database) isn't a failure: the final pass,
// with the service stopped, settles it.
func SenderSpec(spec Spec, item Mount, receiver string) swarm.ServiceSpec {
	source := volumeMount(item, "/from", true)
	from := "/from/"
	args := []string{"rsync", "-aHs", "--numeric-ids", "--delete", "--modify-window=-1"}
	if item.Kind == "bind" {
		source = mount.Mount{ReadOnly: true, Source: "/", Target: "/host", Type: mount.TypeBind}
		from = "/host/." + item.Source
		args = append(args, "--relative")
	}
	args = append(args, from, "rsync://homerun@"+receiver+"/data/")
	quoted := make([]string, len(args))
	for index, arg := range args {
		quoted[index] = "'" + strings.ReplaceAll(arg, "'", `'\''`) + "'"
	}
	script := "apk add --no-cache rsync >/dev/null || exit 20; " +
		"for attempt in $(seq 1 60); do " + strings.Join(quoted, " ") + "; code=$?; " +
		"case $code in 0|24) exit 0;; 5|10|12|35) sleep 2;; *) exit $code;; esac; done; exit 10"
	return taskSpec(spec, receiver+"-send", spec.SourceNodeID, source, script, []string{"RSYNC_PASSWORD=" + spec.Secret})
}

// volumeMount is item as a named volume at target, created with item's
// labels on a node that doesn't have it yet.
func volumeMount(item Mount, target string, readOnly bool) mount.Mount {
	return mount.Mount{
		ReadOnly:      readOnly,
		Source:        item.Source,
		Target:        target,
		Type:          mount.TypeVolume,
		VolumeOptions: &mount.VolumeOptions{Labels: item.Labels},
	}
}

// taskSpec is a single run-once task of spec.Image pinned to node, on the
// overlay, running script.
func taskSpec(spec Spec, name, node string, target mount.Mount, script string, env []string) swarm.ServiceSpec {
	one := uint64(1)
	labels := dockerapi.HelperLabels(map[string]string{MigrationLabel: "true"})
	return swarm.ServiceSpec{
		Annotations: swarm.Annotations{Labels: labels, Name: name},
		Mode:        swarm.ServiceMode{Replicated: &swarm.ReplicatedService{Replicas: &one}},
		TaskTemplate: swarm.TaskSpec{
			ContainerSpec: &swarm.ContainerSpec{
				Command: []string{"sh", "-c", script},
				Env:     env,
				Image:   spec.Image,
				Labels:  labels,
				Mounts:  []mount.Mount{target},
			},
			Networks:      []swarm.NetworkAttachmentConfig{{Target: spec.Network}},
			Placement:     &swarm.Placement{Constraints: []string{"node.id==" + node}},
			RestartPolicy: &swarm.RestartPolicy{Condition: swarm.RestartPolicyConditionNone},
		},
	}
}
