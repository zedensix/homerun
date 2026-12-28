import {
	and,
	count,
	desc,
	eq,
	inArray,
	isNotNull,
	isNull,
	max,
	or,
	type SQL,
} from "drizzle-orm";

import type { BackupRunKind } from "#lib/deploy/revision-config.js";
import { db } from "#lib/server/db/lib.js";
import {
	type BackupRun,
	backupRun,
	storageVolume,
} from "#lib/server/db/schema.js";
import {
	type ListQuery,
	type PagedResult,
	searchCondition,
} from "#lib/server/list-query.js";

import { BaseDTO } from "./base-dto";

export interface VolumeBackupOutcome {
	error: string | null;
	failed: boolean;
	lastSuccessAt: Date | null;
}

/** How a volume's newest backup went; `success` is null while it still runs. */
export interface VolumeLatestBackup {
	finishedAt: Date | null;
	startedAt: Date;
	success: boolean | null;
}

/** Wraps the `backup_run` table : see ServiceDTO for the pattern this follows. */
export class BackupRunDTO extends BaseDTO<BackupRun> {
	/**
	 * Inserts a new in-progress run for a volume, stamped as started now with
	 * no outcome yet : a backup by default, or a restore of `options.key`.
	 */
	static async create(
		volumeId: string,
		options: { jobId?: string; key?: string | null; kind?: BackupRunKind } = {},
	): Promise<BackupRunDTO> {
		const row: BackupRun = {
			error: null,
			finishedAt: null,
			id: crypto.randomUUID(),
			jobId: options.jobId ?? null,
			key: options.key ?? null,
			kind: options.kind ?? "backup",
			sizeBytes: null,
			startedAt: new Date(),
			success: null,
			volumeId,
		};
		await db.insert(backupRun).values(row);
		return new BackupRunDTO(row);
	}

	/** Loads one run by id; null when missing. */
	static async get(id: string): Promise<BackupRunDTO | null> {
		const [row] = await db
			.select()
			.from(backupRun)
			.where(eq(backupRun.id, id))
			.limit(1);
		return row ? new BackupRunDTO(row) : null;
	}

	/**
	 * Records a run's outcome and finish time, updating both the row and this
	 * instance.
	 */
	async finish(result: {
		error?: string;
		key?: string;
		sizeBytes?: number;
		success: boolean;
	}): Promise<void> {
		const patch = {
			error: result.error ?? null,
			finishedAt: new Date(),
			key: result.key ?? this.row.key,
			sizeBytes: result.sizeBytes ?? null,
			success: result.success,
		};
		await db.update(backupRun).set(patch).where(eq(backupRun.id, this.row.id));
		Object.assign(this.row, patch);
	}

	/** How each volume's latest finished backup went and when one last succeeded, keyed by volume id; a volume with no finished backup has no entry. */
	static async outcomeByVolume(): Promise<Map<string, VolumeBackupOutcome>> {
		const [latest, successes] = await Promise.all([
			db
				.selectDistinctOn([backupRun.volumeId], {
					error: backupRun.error,
					success: backupRun.success,
					volumeId: backupRun.volumeId,
				})
				.from(backupRun)
				.where(and(eq(backupRun.kind, "backup"), isNotNull(backupRun.success)))
				.orderBy(backupRun.volumeId, desc(backupRun.startedAt)),
			db
				.select({ at: max(backupRun.finishedAt), volumeId: backupRun.volumeId })
				.from(backupRun)
				.where(and(eq(backupRun.kind, "backup"), eq(backupRun.success, true)))
				.groupBy(backupRun.volumeId),
		]);
		const lastSuccess = new Map(successes.map((row) => [row.volumeId, row.at]));
		return new Map(
			latest.map((row) => [
				row.volumeId,
				{
					error: row.error,
					failed: row.success === false,
					lastSuccessAt: lastSuccess.get(row.volumeId) ?? null,
				},
			]),
		);
	}

	/** Every volume's newest backup, a running one included, keyed by volume id. */
	static async latestByVolume(): Promise<Map<string, VolumeLatestBackup>> {
		const rows = await db
			.selectDistinctOn([backupRun.volumeId], {
				finishedAt: backupRun.finishedAt,
				startedAt: backupRun.startedAt,
				success: backupRun.success,
				volumeId: backupRun.volumeId,
			})
			.from(backupRun)
			.where(eq(backupRun.kind, "backup"))
			.orderBy(backupRun.volumeId, desc(backupRun.startedAt));
		return new Map(rows.map(({ volumeId, ...run }) => [volumeId, run]));
	}

	/** Most recent runs for one volume, newest first. */
	static async listForVolume(
		volumeId: string,
		limit = 20,
	): Promise<BackupRunDTO[]> {
		const rows = await db
			.select()
			.from(backupRun)
			.where(eq(backupRun.volumeId, volumeId))
			.orderBy(desc(backupRun.startedAt))
			.limit(limit);
		return rows.map((row) => new BackupRunDTO(row));
	}

	/**
	 * Every run across every volume, newest first, with
	 * the volume's own name joined in : for the dashboard Backups page,
	 * which lists across volumes rather than one volume at a time.
	 */
	static async listRecent(
		limit = 50,
	): Promise<Array<{ run: BackupRunDTO; volumeName: string }>> {
		const rows = await db
			.select({ row: backupRun, volumeName: storageVolume.name })
			.from(backupRun)
			.innerJoin(storageVolume, eq(backupRun.volumeId, storageVolume.id))
			.orderBy(desc(backupRun.startedAt))
			.limit(limit);
		return rows.map((r) => ({
			run: new BackupRunDTO(r.row),
			volumeName: r.volumeName,
		}));
	}

	/** One page of `listRecent`, searched/filtered server-side, plus the unpaged total : this history grows without bound, so the page can't just load "the newest 50" and filter those client-side. */
	static async listPaged(
		query: ListQuery,
	): Promise<PagedResult<{ run: BackupRunDTO; volumeName: string }>> {
		const conditions: SQL[] = [];
		const search = searchCondition(query.q, [
			storageVolume.name,
			backupRun.error,
			backupRun.key,
		]);
		if (search) {
			conditions.push(search);
		}
		const volumes = query.filters.volume;
		if (volumes && volumes.length > 0) {
			conditions.push(inArray(backupRun.volumeId, volumes));
		}
		const kinds = query.filters.kind;
		if (kinds && kinds.length > 0) {
			conditions.push(inArray(backupRun.kind, kinds as BackupRunKind[]));
		}
		const outcomes = query.filters.outcome;
		if (outcomes && outcomes.length > 0) {
			const parts: SQL[] = [];
			if (outcomes.includes("running")) {
				parts.push(isNull(backupRun.success));
			}
			if (outcomes.includes("success")) {
				parts.push(eq(backupRun.success, true));
			}
			if (outcomes.includes("failed")) {
				parts.push(eq(backupRun.success, false));
			}
			const combined = or(...parts);
			if (combined) {
				conditions.push(combined);
			}
		}
		const where = and(...conditions);

		const [rows, totals] = await Promise.all([
			db
				.select({ row: backupRun, volumeName: storageVolume.name })
				.from(backupRun)
				.innerJoin(storageVolume, eq(backupRun.volumeId, storageVolume.id))
				.where(where)
				.orderBy(desc(backupRun.startedAt))
				.limit(query.limit)
				.offset(query.offset),
			db
				.select({ total: count() })
				.from(backupRun)
				.innerJoin(storageVolume, eq(backupRun.volumeId, storageVolume.id))
				.where(where),
		]);

		return {
			items: rows.map((r) => ({
				run: new BackupRunDTO(r.row),
				volumeName: r.volumeName,
			})),
			page: query.page,
			perPage: query.perPage,
			total: totals[0]?.total ?? 0,
		};
	}
}
