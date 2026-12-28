import {
	and,
	count,
	desc,
	eq,
	getTableColumns,
	gte,
	inArray,
	isNotNull,
	type SQL,
	sql,
} from "drizzle-orm";

import type { PipelineJob, PipelineStatus } from "#lib/pipelines/types.js";
import { db } from "#lib/server/db/lib.js";
import {
	type PipelineRun,
	pipelineRun,
	repository,
} from "#lib/server/db/schema.js";
import {
	type ListQuery,
	type PagedResult,
	searchCondition,
	sortOrder,
} from "#lib/server/list-query.js";

import { BaseDTO } from "./base-dto";

export type NewPipelineRun = Omit<
	PipelineRun,
	"id" | "traceExported" | "traceServiceId" | "updatedAt"
>;

export interface PipelineStats {
	avgQueueMs: number | null;
	billableMinutes: number;
	costUsd: number;
	failed: number;
	name: string | null;
	p50Ms: number | null;
	p95Ms: number | null;
	repositoryId: string | null;
	runs: number;
	succeeded: number;
}

export type PipelineRunRow = PipelineRun & { repositoryName: string };

export interface KnownRun {
	attempt: number;
	status: PipelineStatus;
}

const aggregates = {
	avgQueueMs: sql<number | null>`avg(${pipelineRun.queueMs})::float8`,
	billableMinutes: sql<number>`coalesce(sum(${pipelineRun.billableMinutes}), 0)::int`,
	costUsd: sql<number>`coalesce(sum(${pipelineRun.costUsd}), 0)::float8`,
	failed: sql<number>`count(*) filter (where ${pipelineRun.status} = 'failure')::int`,
	p50Ms: sql<
		number | null
	>`percentile_cont(0.5) within group (order by ${pipelineRun.durationMs})::float8`,
	p95Ms: sql<
		number | null
	>`percentile_cont(0.95) within group (order by ${pipelineRun.durationMs})::float8`,
	runs: count(),
	succeeded: sql<number>`count(*) filter (where ${pipelineRun.status} = 'success')::int`,
};

function windowOf(
	repositoryId: string | null,
	since: Date | null,
): SQL | undefined {
	return and(
		repositoryId ? eq(pipelineRun.repositoryId, repositoryId) : undefined,
		since ? gte(pipelineRun.createdAt, since) : undefined,
	);
}

/**
 * Wraps the `pipeline_run` table: one CI run (GitHub Actions workflow run,
 * GitLab pipeline, Gitea Actions run) of a watched repository, with its jobs
 * and steps as JSON, its timings and its cost at the repository's runner
 * rates.
 */
export class PipelineRunDTO extends BaseDTO<PipelineRun> {
	/** What's already stored of the given provider run ids for a repository, keyed by run id, to tell which runs need their jobs read again. */
	static async known(
		repositoryId: string,
		externalIds: string[],
	): Promise<Map<string, KnownRun>> {
		if (externalIds.length === 0) {
			return new Map();
		}
		const rows = await db
			.select({
				attempt: pipelineRun.attempt,
				externalId: pipelineRun.externalId,
				status: pipelineRun.status,
			})
			.from(pipelineRun)
			.where(
				and(
					eq(pipelineRun.repositoryId, repositoryId),
					inArray(pipelineRun.externalId, externalIds),
				),
			);
		return new Map(
			rows.map((row) => [
				row.externalId,
				{ attempt: row.attempt, status: row.status },
			]),
		);
	}

	/** Inserts a run or replaces what was stored of it, marking its trace as not exported yet so the new state gets exported. */
	static async upsert(input: NewPipelineRun): Promise<void> {
		await db
			.insert(pipelineRun)
			.values({ ...input, id: crypto.randomUUID() })
			.onConflictDoUpdate({
				set: { ...input, traceExported: false },
				target: [pipelineRun.repositoryId, pipelineRun.externalId],
			});
	}

	/** Finished runs of a repository whose trace hasn't been exported yet, oldest first, at most `limit`. */
	static async listUnexported(
		repositoryId: string,
		limit = 50,
	): Promise<PipelineRunDTO[]> {
		const rows = await db
			.select()
			.from(pipelineRun)
			.where(
				and(
					eq(pipelineRun.repositoryId, repositoryId),
					eq(pipelineRun.traceExported, false),
					isNotNull(pipelineRun.finishedAt),
				),
			)
			.orderBy(pipelineRun.createdAt)
			.limit(limit);
		return rows.map((row) => new PipelineRunDTO(row));
	}

	/** Records that this run's trace went out, under `traceId`, filed under `serviceId` (null: Homerun's own traces). */
	async markExported(traceId: string, serviceId: string | null): Promise<void> {
		await db
			.update(pipelineRun)
			.set({ traceExported: true, traceId, traceServiceId: serviceId })
			.where(eq(pipelineRun.id, this.row.id));
		this.row.traceExported = true;
		this.row.traceId = traceId;
		this.row.traceServiceId = serviceId;
	}

	/**
	 * One page of a repository's runs, or every repository's when
	 * `repositoryId` is null, each with its repository's name, newest first
	 * unless sorted otherwise. `q` matches the workflow name, branch, commit
	 * title or SHA, and the repository; the `status` filter keeps the given
	 * statuses.
	 */
	static async list(
		repositoryId: string | null,
		query: ListQuery,
	): Promise<PagedResult<PipelineRunRow>> {
		const statuses = query.filters.status ?? [];
		const where = and(
			repositoryId ? eq(pipelineRun.repositoryId, repositoryId) : undefined,
			searchCondition(query.q, [
				pipelineRun.name,
				pipelineRun.branch,
				pipelineRun.title,
				pipelineRun.commitSha,
				repository.fullName,
			]),
			statuses.length
				? inArray(pipelineRun.status, statuses as PipelineStatus[])
				: undefined,
		);
		const [items, [{ total }]] = await Promise.all([
			db
				.select({
					...getTableColumns(pipelineRun),
					repositoryName: repository.fullName,
				})
				.from(pipelineRun)
				.innerJoin(repository, eq(repository.id, pipelineRun.repositoryId))
				.where(where)
				.orderBy(
					...sortOrder(
						query.sort,
						{
							cost: pipelineRun.costUsd,
							created: pipelineRun.createdAt,
							duration: pipelineRun.durationMs,
							name: pipelineRun.name,
						},
						desc(pipelineRun.createdAt),
					),
				)
				.limit(query.limit)
				.offset(query.offset),
			db
				.select({ total: count() })
				.from(pipelineRun)
				.innerJoin(repository, eq(repository.id, pipelineRun.repositoryId))
				.where(where),
		]);
		return { items, page: query.page, perPage: query.perPage, total };
	}

	/** How many runs `list` would find in all, going on and failed, whatever its own `status` filter says. */
	static async statusCounts(
		repositoryId: string | null,
		query: ListQuery,
	): Promise<{ failed: number; running: number; total: number }> {
		const rows = await db
			.select({ status: pipelineRun.status, total: count() })
			.from(pipelineRun)
			.innerJoin(repository, eq(repository.id, pipelineRun.repositoryId))
			.where(
				and(
					repositoryId ? eq(pipelineRun.repositoryId, repositoryId) : undefined,
					searchCondition(query.q, [
						pipelineRun.name,
						pipelineRun.branch,
						pipelineRun.title,
						pipelineRun.commitSha,
						repository.fullName,
					]),
				),
			)
			.groupBy(pipelineRun.status);
		const sum = (statuses: PipelineStatus[]) =>
			rows
				.filter((row) => statuses.includes(row.status))
				.reduce((total, row) => total + row.total, 0);
		return {
			failed: sum(["failure"]),
			running: sum(["queued", "running"]),
			total: rows.reduce((total, row) => total + row.total, 0),
		};
	}

	/** Totals over a repository's runs, or every repository's when `repositoryId` is null, since `since` (all of them when null): counts, success and failure, p50/p95 duration, mean queue time, billable minutes and cost. */
	static async stats(
		repositoryId: string | null,
		since: Date | null,
	): Promise<PipelineStats> {
		const [row] = await db
			.select(aggregates)
			.from(pipelineRun)
			.where(windowOf(repositoryId, since));
		return { ...row, name: null, repositoryId };
	}

	/** The same totals per workflow name of one repository since `since`, busiest first. */
	static async byWorkflow(
		repositoryId: string,
		since: Date | null,
	): Promise<PipelineStats[]> {
		const rows = await db
			.select({ ...aggregates, name: pipelineRun.name })
			.from(pipelineRun)
			.where(windowOf(repositoryId, since))
			.groupBy(pipelineRun.name)
			.orderBy(desc(count()));
		return rows.map((row) => ({ ...row, repositoryId }));
	}

	/** The same totals per repository since `since`, keyed by repository id. */
	static async byRepository(
		since: Date | null,
	): Promise<Map<string, PipelineStats>> {
		const rows = await db
			.select({
				...aggregates,
				name: repository.fullName,
				repositoryId: pipelineRun.repositoryId,
			})
			.from(pipelineRun)
			.innerJoin(repository, eq(repository.id, pipelineRun.repositoryId))
			.where(windowOf(null, since))
			.groupBy(pipelineRun.repositoryId, repository.fullName);
		return new Map(rows.map((row) => [row.repositoryId, row]));
	}

	/** One run of one repository; null when missing or when it belongs to another repository. */
	static async getForRepository(
		repositoryId: string,
		id: string,
	): Promise<PipelineRunDTO | null> {
		const [row] = await db
			.select()
			.from(pipelineRun)
			.where(
				and(eq(pipelineRun.repositoryId, repositoryId), eq(pipelineRun.id, id)),
			)
			.limit(1);
		return row ? new PipelineRunDTO(row) : null;
	}

	/** Every run of a repository, for re-costing them. */
	static async listForRepository(
		repositoryId: string,
	): Promise<PipelineRunDTO[]> {
		const rows = await db
			.select()
			.from(pipelineRun)
			.where(eq(pipelineRun.repositoryId, repositoryId));
		return rows.map((row) => new PipelineRunDTO(row));
	}

	/** Replaces the run's jobs and total cost after its rates changed. */
	async setCost(costUsd: number, jobs: PipelineJob[]): Promise<void> {
		await db
			.update(pipelineRun)
			.set({ costUsd, jobs })
			.where(eq(pipelineRun.id, this.row.id));
		this.row.costUsd = costUsd;
		this.row.jobs = jobs;
	}
}
