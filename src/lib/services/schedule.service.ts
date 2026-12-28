import { resolve } from "$app/paths";

import { describeCronJobTarget } from "#lib/cron/job-script.js";
import {
	BackupRunDTO,
	type VolumeLatestBackup,
} from "#lib/dto/backup-run-dto.js";
import { CronJobDTO } from "#lib/dto/cron-job/dto.js";
import { CronJobRunDTO } from "#lib/dto/cron-job/run-dto.js";
import { S3DestinationDTO } from "#lib/dto/s3-destination-dto.js";
import { ServiceDTO } from "#lib/dto/service/dto.js";
import { StorageVolumeDTO } from "#lib/dto/storage-volume-dto.js";
import {
	type LastRun,
	nextRun,
	type ScheduleEntry,
	scheduleWords,
} from "#lib/scheduling/entries.js";

const DEFAULT_BACKUP_SCHEDULE = "0 3 * * *";

/** Everything that runs on a timer, whatever table it lives in. */
class ScheduleServiceClass {
	/** Cron jobs, volume backups and scheduled redeploys, in no particular order. */
	async list(): Promise<ScheduleEntry[]> {
		const now = new Date();
		const [cronJobs, backups, redeploys] = await Promise.all([
			CronJobDTO.list().then((jobs) => this.cronJobs(jobs, now)),
			this.#backups(now),
			this.#redeploys(now),
		]);
		return [...cronJobs, ...backups, ...redeploys];
	}

	/** The given cron jobs as schedule rows, each with how its newest run went. */
	async cronJobs(
		jobs: CronJobDTO[],
		now = new Date(),
	): Promise<ScheduleEntry[]> {
		const latest = await CronJobRunDTO.latestByJob();
		return jobs.map((dto) => {
			const job = dto.toJSON();
			const run = latest.get(job.id);
			return {
				cronJobId: job.id,
				detail:
					job.kind === "exec" ? "This server" : describeCronJobTarget(job),
				enabled: job.enabled,
				error: run?.error ?? null,
				href: resolve("/(protected)/cron-jobs/[cronJobId]", {
					cronJobId: job.id,
				}),
				id: `cron-job:${job.id}`,
				kind: "cron-job" as const,
				lastRun: run ?? null,
				name: job.name,
				nextRun: nextRun(job.schedule, job.enabled, now),
				runs: scheduleWords(job.schedule),
			};
		});
	}

	/** Backed-up volumes, one row per schedule: volumes backed up at the same time go out together. */
	async #backups(now: Date): Promise<ScheduleEntry[]> {
		const [volumes, destinations, latest] = await Promise.all([
			StorageVolumeDTO.list(),
			S3DestinationDTO.list(),
			BackupRunDTO.latestByVolume(),
		]);
		const names = new Map(destinations.map((row) => [row.id, row.name]));
		const bySchedule = Map.groupBy(
			volumes.map((dto) => dto.toJSON()).filter((row) => row.backupEnabled),
			(row) => row.backupSchedule ?? DEFAULT_BACKUP_SCHEDULE,
		);
		return [...bySchedule].map(([schedule, rows]) => {
			const runs = rows.flatMap((row) => latest.get(row.id) ?? []);
			const only = rows.length === 1 ? rows[0] : undefined;
			const failed = rows.filter(
				(row) => latest.get(row.id)?.success === false,
			);
			return {
				cronJobId: null,
				detail: only
					? (only.s3DestinationId && names.get(only.s3DestinationId)) ||
						"No destination"
					: `${rows.length} volumes`,
				enabled: true,
				error: failed.length
					? `Failed: ${failed.map((row) => row.name).join(", ")}`
					: null,
				href: only
					? resolve("/(protected)/storage/[volumeId]", { volumeId: only.id })
					: resolve("backups"),
				id: `backup:${schedule}`,
				kind: "backup" as const,
				lastRun: combineRuns(runs),
				name: only ? `Back up ${only.name}` : "Back up volumes",
				nextRun: nextRun(schedule, true, now),
				runs: scheduleWords(schedule),
			};
		});
	}

	async #redeploys(now: Date): Promise<ScheduleEntry[]> {
		const services = await ServiceDTO.listWithStackNames();
		return services
			.map(({ service, stackName }) => ({ row: service.toJSON(), stackName }))
			.filter(({ row }) => row.cronEnabled && row.cronSchedule)
			.map(({ row, stackName }) => ({
				cronJobId: null,
				detail: stackName,
				enabled: true,
				error: null,
				href: resolve("/(protected)/services/[serviceId]/settings/automation", {
					serviceId: row.id,
				}),
				id: `redeploy:${row.id}`,
				kind: "redeploy" as const,
				lastRun: row.cronLastRunAt
					? { finishedAt: null, startedAt: row.cronLastRunAt, success: null }
					: null,
				name: `Redeploy ${row.name}`,
				nextRun: nextRun(row.cronSchedule, true, now),
				runs: scheduleWords(row.cronSchedule ?? ""),
			}));
	}
}

/** Runs that went out together as one: how long they took between them, failed as soon as one did. */
function combineRuns(runs: VolumeLatestBackup[]): LastRun | null {
	const first = runs[0];
	if (!first) {
		return null;
	}
	const startedAt = new Date(
		Math.max(...runs.map((run) => run.startedAt.getTime())),
	);
	const tookMs = runs.reduce(
		(total, run) =>
			total +
			(run.finishedAt ? run.finishedAt.getTime() - run.startedAt.getTime() : 0),
		0,
	);
	const running = runs.some((run) => run.success === null);
	return {
		finishedAt: running ? null : new Date(startedAt.getTime() + tookMs),
		startedAt,
		success: runs.some((run) => run.success === false)
			? false
			: running
				? null
				: true,
	};
}

export const ScheduleService = new ScheduleServiceClass();
