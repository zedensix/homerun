package worker

import (
	"context"

	"github.com/zedensix/homerun/internal/jobs"
	"github.com/zedensix/homerun/internal/jobs/backup"
	"github.com/zedensix/homerun/internal/jobs/cleanup"
	"github.com/zedensix/homerun/internal/jobs/cronjob"
	"github.com/zedensix/homerun/internal/jobs/deploy"
	"github.com/zedensix/homerun/internal/jobs/imagescan"
	"github.com/zedensix/homerun/internal/jobs/nodemigrate"
)

// Executor runs one job and returns its result, stored as the row's
// executor_result for the TypeScript finalize step.
type Executor func(ctx context.Context, job jobs.Job) (map[string]any, error)

// Executors maps a job type to the executor that runs it.
var Executors = map[string]Executor{
	"backup":         backup.Run,
	"backup_restore": backup.Run,
	"cron_job":       cronjob.Run,
	"deploy":         deploy.Run,
	"docker_cleanup": cleanup.Run,
	"image_scan":     imagescan.Run,
	"node_migration": nodemigrate.Run,
}
