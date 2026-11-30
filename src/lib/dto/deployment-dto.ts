import {
	and,
	count,
	desc,
	eq,
	gt,
	inArray,
	isNotNull,
	isNull,
	lte,
	ne,
	not,
	or,
	type SQL,
	sql,
} from "drizzle-orm";

import type { RevisionConfig } from "#lib/deploy/revision-config.js";
import {
	CLEARED_ON_SUPERSEDE,
	retainedRevisions,
	type RevisionLike,
} from "#lib/deploy/revisions.js";
import { DEPLOY_TRIGGERS, type DeployTrigger } from "#lib/deploy/trigger.js";
import { db } from "#lib/server/db/lib.js";
import {
	type Deployment,
	deployment,
	service,
	user,
} from "#lib/server/db/schema.js";
import {
	type ListQuery,
	narrowFilter,
	type PagedResult,
	searchCondition,
} from "#lib/server/list-query.js";
import type { ContainerStatus, RevisionHealth } from "#lib/types.js";

import { BaseDTO } from "./base-dto";

/** One deployment as a service's Activity card reads it. */
export interface DeploymentActivityRow {
	actorName: string | null;
	createdAt: Date;
	errorMessage: string | null;
	gitCommit: string | null;
	id: string;
	imageRef: string | null;
	rollbackOfDeploymentId: string | null;
	status: ContainerStatus;
	trigger: DeployTrigger | null;
}
import { InstanceSettingsDTO } from "./instance-settings/dto";

export interface NewDeploymentInput {
	// Lets a caller pre-generate the id (e.g. the client, so it can start
	// polling the progress endpoint before the create-deployment request
	// even resolves) : falls back to a fresh one when omitted.
	environment?: string;
	gitCommit?: string | null;
	id?: string;
	log?: string;
	restoreConfig?: boolean;
	rollbackOfDeploymentId?: string | null;
	serviceId: string;
	status: Deployment["status"];
	trigger?: Deployment["trigger"];
	userId: string;
}

export type DeploymentUpdateInput = Partial<
	Pick<
		Deployment,
		| "buildSource"
		| "configSnapshot"
		| "containerId"
		| "errorMessage"
		| "finishedAt"
		| "gitCommit"
		| "gitRef"
		| "health"
		| "imageDigest"
		| "imageId"
		| "imageRef"
		| "log"
		| "startedAt"
		| "status"
	>
>;

const DEPLOYMENT_STATUSES: readonly ContainerStatus[] = [
	"pending",
	"pulling",
	"starting",
	"running",
	"stopped",
	"failed",
];

const IN_FLIGHT_STATUSES: ContainerStatus[] = [
	"pending",
	"pulling",
	"starting",
];

export interface ActivityDeploymentRow {
	createdAt: Date;
	environment: string;
	errorMessage: string | null;
	finishedAt: Date | null;
	gitCommit: string | null;
	id: string;
	imageRef: string | null;
	serviceId: string;
	serviceName: string;
	serviceSlug: string;
	startedAt: Date | null;
	status: ContainerStatus;
	trigger: DeployTrigger | null;
}

export interface DeploymentHistoryRow {
	deployment: DeploymentDTO;
	serviceName: string;
	serviceSlug: string;
	userName: string | null;
}

/** Wraps the `deployment` table : see ServiceDTO for the pattern this follows. */
export class DeploymentDTO extends BaseDTO<Deployment> {
	/**
	 * Loads one deployment by id, unscoped : callers must check ownership
	 * themselves.
	 */
	static async get(id: string): Promise<DeploymentDTO | null> {
		const [row] = await db
			.select()
			.from(deployment)
			.where(eq(deployment.id, id))
			.limit(1);
		return row ? new DeploymentDTO(row) : null;
	}

	/** Most recent deployments of one service, newest first. */
	static async listForService(
		serviceId: string,
		limit = 10,
	): Promise<DeploymentDTO[]> {
		const rows = await db
			.select()
			.from(deployment)
			.where(eq(deployment.serviceId, serviceId))
			.orderBy(desc(deployment.createdAt))
			.limit(limit);
		return rows.map((row) => new DeploymentDTO(row));
	}

	/**
	 * A service's rollback candidates : deployments that produced an image and
	 * reached running or stopped, newest first.
	 */
	static async listRevisions(
		serviceId: string,
		limit = 50,
	): Promise<DeploymentDTO[]> {
		const rows = await db
			.select()
			.from(deployment)
			.where(
				and(
					eq(deployment.serviceId, serviceId),
					isNotNull(deployment.imageRef),
					inArray(deployment.status, ["running", "stopped"]),
				),
			)
			.orderBy(desc(deployment.createdAt))
			.limit(limit);
		return rows.map((row) => new DeploymentDTO(row));
	}

	/**
	 * Loads the given deployments of one service, in no particular order;
	 * ids that don't exist or belong to another service are skipped.
	 */
	static async listByIdsForService(
		serviceId: string,
		ids: string[],
	): Promise<DeploymentDTO[]> {
		if (ids.length === 0) {
			return [];
		}
		const rows = await db
			.select()
			.from(deployment)
			.where(
				and(eq(deployment.serviceId, serviceId), inArray(deployment.id, ids)),
			);
		return rows.map((row) => new DeploymentDTO(row));
	}

	/**
	 * Clears `healthy`/`watching` on every other deployment of the service,
	 * called once a deploy of it succeeds so only the revision now running
	 * carries a live health state; `unhealthy`/`rolled_back` stay as history.
	 * A health watch still running for one of those rows then fails its
	 * `settleHealth` and can't write back.
	 */
	static async clearSupersededHealth(
		serviceId: string,
		currentDeploymentId: string,
	): Promise<void> {
		await db
			.update(deployment)
			.set({ health: null })
			.where(
				and(
					eq(deployment.serviceId, serviceId),
					ne(deployment.id, currentDeploymentId),
					inArray(deployment.health, CLEARED_ON_SUPERSEDE),
				),
			);
	}

	/**
	 * The health of each service's current revision (its newest running or
	 * stopped deployment) and why it was judged unhealthy, keyed by service
	 * id. A service whose current revision carries no health state is left out.
	 */
	static async currentHealth(
		serviceIds: string[],
	): Promise<Map<string, { health: RevisionHealth; reason: string | null }>> {
		if (serviceIds.length === 0) {
			return new Map();
		}
		const rows = await db
			.selectDistinctOn([deployment.serviceId], {
				health: deployment.health,
				reason: deployment.healthReason,
				serviceId: deployment.serviceId,
			})
			.from(deployment)
			.where(
				and(
					inArray(deployment.serviceId, serviceIds),
					inArray(deployment.status, ["running", "stopped"]),
				),
			)
			.orderBy(deployment.serviceId, desc(deployment.createdAt));
		return new Map(
			rows.flatMap((row) =>
				row.health
					? [
							[
								row.serviceId,
								{ health: row.health, reason: row.reason },
							] as const,
						]
					: [],
			),
		);
	}

	/**
	 * Every deployment whose health is still being watched after rollout, for the
	 * auto-rollback checker.
	 */
	static async listWatching(): Promise<DeploymentDTO[]> {
		const rows = await db
			.select()
			.from(deployment)
			.where(eq(deployment.health, "watching"));
		return rows.map((row) => new DeploymentDTO(row));
	}

	/** Loads one deployment by id only if it belongs to the given service. */
	static async getForService(
		serviceId: string,
		id: string,
	): Promise<DeploymentDTO | null> {
		const [row] = await db
			.select()
			.from(deployment)
			.where(and(eq(deployment.id, id), eq(deployment.serviceId, serviceId)))
			.limit(1);
		return row ? new DeploymentDTO(row) : null;
	}

	/**
	 * The revisions kept across every service (the newest distinct images per
	 * service, as many as the instance's retained images setting allows), whose
	 * images must survive cleanup and mirror garbage collection.
	 */
	static async listRetainedRevisions(): Promise<RevisionLike[]> {
		const rows = await db
			.select({
				buildSource: deployment.buildSource,
				createdAt: deployment.createdAt,
				health: deployment.health,
				id: deployment.id,
				imageDigest: deployment.imageDigest,
				imageId: deployment.imageId,
				imageRef: deployment.imageRef,
				rollbackOfDeploymentId: deployment.rollbackOfDeploymentId,
				serviceId: deployment.serviceId,
				status: deployment.status,
			})
			.from(deployment)
			.where(
				and(
					isNotNull(deployment.imageRef),
					inArray(deployment.status, ["running", "stopped"]),
				),
			)
			.orderBy(desc(deployment.createdAt));
		const settings = await InstanceSettingsDTO.get();
		return retainedRevisions(rows, settings.retainedImagesPerService);
	}

	/** Every failed deployment attempt for a service, newest first : for the Errors tab. */
	static async listFailedForService(
		serviceId: string,
		limit = 50,
		since: Date | null = null,
	): Promise<DeploymentDTO[]> {
		const conditions = [
			eq(deployment.serviceId, serviceId),
			eq(deployment.status, "failed"),
		];
		if (since) {
			conditions.push(gt(deployment.createdAt, since));
		}
		const rows = await db
			.select()
			.from(deployment)
			.where(and(...conditions))
			.orderBy(desc(deployment.createdAt))
			.limit(limit);
		return rows.map((row) => new DeploymentDTO(row));
	}

	/**
	 * Counts a service's failed deployments created at or before `until`, so the
	 * Errors tab can say how many a dismissal is hiding.
	 */
	static async countFailedForServiceUpTo(
		serviceId: string,
		until: Date,
	): Promise<number> {
		const [row] = await db
			.select({ total: count() })
			.from(deployment)
			.where(
				and(
					eq(deployment.serviceId, serviceId),
					eq(deployment.status, "failed"),
					lte(deployment.createdAt, until),
				),
			);
		return row?.total ?? 0;
	}

	/** How many deployments `serviceId` has had up to and including `until`, which numbers a deployment within its service ("Deployment #12"). */
	static async countForServiceUpTo(
		serviceId: string,
		until: Date,
	): Promise<number> {
		const [row] = await db
			.select({ total: count() })
			.from(deployment)
			.where(
				and(
					eq(deployment.serviceId, serviceId),
					lte(deployment.createdAt, until),
				),
			);
		return row?.total ?? 0;
	}

	/** Every deployment of these services created since `since`, oldest first: the deploy markers on a service's lane. */
	static async listSinceForServices(
		serviceIds: string[],
		since: Date,
	): Promise<
		{ createdAt: Date; serviceId: string; status: ContainerStatus }[]
	> {
		if (serviceIds.length === 0) {
			return [];
		}
		return await db
			.select({
				createdAt: deployment.createdAt,
				serviceId: deployment.serviceId,
				status: deployment.status,
			})
			.from(deployment)
			.where(
				and(
					inArray(deployment.serviceId, serviceIds),
					gt(deployment.createdAt, since),
				),
			)
			.orderBy(deployment.createdAt);
	}

	/**
	 * A service's deployments from `since` on (all of them when null), oldest
	 * first and the latest 500 at most, with who started each one, for its
	 * Activity card's Deploys lane.
	 */
	static async listServiceActivity(
		serviceId: string,
		since: Date | null,
	): Promise<DeploymentActivityRow[]> {
		const rows = await db
			.select({
				actorName: user.name,
				createdAt: deployment.createdAt,
				errorMessage: deployment.errorMessage,
				gitCommit: deployment.gitCommit,
				id: deployment.id,
				imageRef: deployment.imageRef,
				rollbackOfDeploymentId: deployment.rollbackOfDeploymentId,
				status: deployment.status,
				trigger: deployment.trigger,
			})
			.from(deployment)
			.leftJoin(user, eq(user.id, deployment.userId))
			.where(
				since
					? and(
							eq(deployment.serviceId, serviceId),
							gt(deployment.createdAt, since),
						)
					: eq(deployment.serviceId, serviceId),
			)
			.orderBy(desc(deployment.createdAt))
			.limit(500);
		return rows.reverse();
	}

	/** Recent deployments across a set of services, for a stack's own summary. */
	static async listRecentForServices(
		serviceIds: string[],
		limit = 5,
	): Promise<
		Array<{
			deployment: DeploymentDTO;
			serviceName: string | null;
			serviceSlug: string | null;
		}>
	> {
		if (serviceIds.length === 0) {
			return [];
		}
		const rows = await db
			.select({
				row: deployment,
				serviceName: service.name,
				serviceSlug: service.slug,
			})
			.from(deployment)
			.leftJoin(service, eq(deployment.serviceId, service.id))
			.where(inArray(deployment.serviceId, serviceIds))
			.orderBy(desc(deployment.createdAt))
			.limit(limit);
		return rows.map((r) => ({
			deployment: new DeploymentDTO(r.row),
			serviceName: r.serviceName,
			serviceSlug: r.serviceSlug,
		}));
	}

	/** The newest deployments across every service, plus each row's service name/slug, for the dashboard. */
	static async listRecent(limit = 5): Promise<
		Array<{
			deployment: DeploymentDTO;
			serviceName: string | null;
			serviceSlug: string | null;
		}>
	> {
		const rows = await db
			.select({
				row: deployment,
				serviceName: service.name,
				serviceSlug: service.slug,
			})
			.from(deployment)
			.leftJoin(service, eq(deployment.serviceId, service.id))
			.orderBy(desc(deployment.createdAt))
			.limit(limit);
		return rows.map((r) => ({
			deployment: new DeploymentDTO(r.row),
			serviceName: r.serviceName,
			serviceSlug: r.serviceSlug,
		}));
	}

	/**
	 * The dashboard's activity lanes: deployments still pending, pulling or
	 * starting that were created in the last `inFlightWindowMs` (older ones are
	 * stranded rows, not live work) with their progress log, and the newest
	 * finished ones, each with its service's name and slug.
	 */
	static async listActivity(
		finishedLimit: number,
		inFlightWindowMs: number,
	): Promise<{
		finished: ActivityDeploymentRow[];
		inFlight: (ActivityDeploymentRow & { log: string | null })[];
	}> {
		const columns = {
			createdAt: deployment.createdAt,
			environment: deployment.environment,
			errorMessage: deployment.errorMessage,
			finishedAt: deployment.finishedAt,
			gitCommit: deployment.gitCommit,
			id: deployment.id,
			imageRef: deployment.imageRef,
			serviceId: deployment.serviceId,
			serviceName: service.name,
			serviceSlug: service.slug,
			startedAt: deployment.startedAt,
			status: deployment.status,
			trigger: deployment.trigger,
		};
		const live = inArray(deployment.status, IN_FLIGHT_STATUSES);
		const [inFlight, finished] = await Promise.all([
			db
				.select({ ...columns, log: deployment.log })
				.from(deployment)
				.innerJoin(service, eq(deployment.serviceId, service.id))
				.where(
					and(
						live,
						gt(deployment.createdAt, new Date(Date.now() - inFlightWindowMs)),
					),
				)
				.orderBy(desc(deployment.createdAt))
				.limit(20),
			db
				.select(columns)
				.from(deployment)
				.innerJoin(service, eq(deployment.serviceId, service.id))
				.where(not(live))
				.orderBy(desc(deployment.createdAt))
				.limit(finishedLimit),
		]);
		return { finished, inFlight };
	}

	/** Every environment name recorded on at least one deployment, for the deployment history page's filter. */
	static async listEnvironments(): Promise<string[]> {
		const rows = await db
			.selectDistinct({ environment: deployment.environment })
			.from(deployment)
			.orderBy(deployment.environment);
		return rows.map((row) => row.environment);
	}

	/** The git commit of the newest deployment of a service that started by `at` and recorded one, or null. */
	static async commitAt(serviceId: string, at: Date): Promise<string | null> {
		const [row] = await db
			.select({ gitCommit: deployment.gitCommit })
			.from(deployment)
			.where(
				and(
					eq(deployment.serviceId, serviceId),
					isNotNull(deployment.gitCommit),
					lte(deployment.createdAt, at),
					ne(deployment.status, "failed"),
				),
			)
			.orderBy(desc(deployment.createdAt))
			.limit(1);
		return row?.gitCommit ?? null;
	}

	/**
	 * One page of every deployment across all services, newest first, for the
	 * deployment history page. Searches service name/slug, image, git ref and
	 * commit and the error; filters on `status` and `trigger` (`rollback`
	 * matches any deploy with a rollback target, the others the recorded
	 * trigger).
	 */
	static async listPaged(
		query: ListQuery,
	): Promise<PagedResult<DeploymentHistoryRow>> {
		const conditions: SQL[] = [];
		const search = searchCondition(query.q, [
			service.name,
			service.slug,
			deployment.imageRef,
			deployment.gitRef,
			deployment.gitCommit,
			deployment.errorMessage,
		]);
		if (search) {
			conditions.push(search);
		}
		const statuses = narrowFilter(query.filters.status, DEPLOYMENT_STATUSES);
		if (statuses.length > 0) {
			conditions.push(inArray(deployment.status, statuses));
		}
		const environments = query.filters.environment ?? [];
		if (environments.length > 0) {
			conditions.push(inArray(deployment.environment, environments));
		}
		const triggers = query.filters.trigger ?? [];
		const deployTriggers = narrowFilter(triggers, DEPLOY_TRIGGERS);
		const triggerParts: SQL[] = [];
		if (triggers.includes("rollback")) {
			triggerParts.push(
				and(
					isNotNull(deployment.rollbackOfDeploymentId),
					or(isNull(deployment.trigger), ne(deployment.trigger, "promote")),
				) as SQL,
			);
		}
		if (deployTriggers.length > 0) {
			triggerParts.push(
				and(
					inArray(deployment.trigger, deployTriggers),
					or(
						isNull(deployment.rollbackOfDeploymentId),
						eq(deployment.trigger, "promote"),
					),
				) as SQL,
			);
		}
		if (triggers.length > 0) {
			conditions.push(or(...triggerParts) ?? sql`false`);
		}
		const where = and(...conditions);

		const [rows, totals] = await Promise.all([
			db
				.select({
					row: deployment,
					serviceName: service.name,
					serviceSlug: service.slug,
					userName: user.name,
				})
				.from(deployment)
				.innerJoin(service, eq(deployment.serviceId, service.id))
				.leftJoin(user, eq(deployment.userId, user.id))
				.where(where)
				.orderBy(desc(deployment.createdAt))
				.limit(query.limit)
				.offset(query.offset),
			db
				.select({ total: count() })
				.from(deployment)
				.innerJoin(service, eq(deployment.serviceId, service.id))
				.where(where),
		]);
		return {
			items: rows.map((r) => ({
				deployment: new DeploymentDTO(r.row),
				serviceName: r.serviceName,
				serviceSlug: r.serviceSlug,
				userName: r.userName,
			})),
			page: query.page,
			perPage: query.perPage,
			total: totals[0]?.total ?? 0,
		};
	}

	/**
	 * Inserts a new deployment row, its log empty unless `input.log` opens it,
	 * using the caller's pre-generated id when one is given.
	 */
	static async create(input: NewDeploymentInput): Promise<DeploymentDTO> {
		const now = new Date();
		const row: Deployment = {
			buildSource: null,
			configSnapshot: null,
			containerId: null,
			createdAt: now,
			environment: input.environment ?? "production",
			errorMessage: null,
			finishedAt: null,
			gitCommit: input.gitCommit ?? null,
			gitRef: null,
			health: null,
			healthReason: null,
			id: input.id || crypto.randomUUID(),
			imageDigest: null,
			imageId: null,
			imageRef: null,
			log: input.log ?? "",
			restoreConfig: input.restoreConfig ?? false,
			rollbackOfDeploymentId: input.rollbackOfDeploymentId ?? null,
			serviceId: input.serviceId,
			startedAt: now,
			status: input.status,
			trigger: input.trigger ?? null,
			userId: input.userId,
		};
		await db.insert(deployment).values(row);
		return new DeploymentDTO(row);
	}

	/** Writes the given fields to the row and mirrors them onto this instance. */
	async update(input: DeploymentUpdateInput): Promise<void> {
		await db
			.update(deployment)
			.set(input)
			.where(eq(deployment.id, this.row.id));
		Object.assign(this.row, input);
	}

	/**
	 * Records the outcome of this deployment's health watch, only while the
	 * row is still `watching`: once a newer deploy cleared it, the write is
	 * dropped so a superseded watch can't bring back a stale state.
	 *
	 * @param reason Why the watch judged it unhealthy, kept for the API and CLI.
	 * @returns Whether the row was still being watched and got updated.
	 */
	async settleHealth(
		health: RevisionHealth | null,
		reason: string | null = null,
	): Promise<boolean> {
		const updated = await db
			.update(deployment)
			.set({ health, healthReason: reason })
			.where(
				and(eq(deployment.id, this.row.id), eq(deployment.health, "watching")),
			)
			.returning({ id: deployment.id });
		if (updated.length === 0) {
			return false;
		}
		this.row.health = health;
		this.row.healthReason = reason;
		return true;
	}

	/** Appends one line to the live progress log (see the `deployment.log` column). */
	async appendLog(line: string): Promise<void> {
		const next = `${this.row.log ?? ""}${line}\n`;
		await this.update({ log: next });
	}

	/** The deployment's id. */
	get id(): string {
		return this.row.id;
	}
	/**
	 * The live progress log accumulated so far, empty when nothing was written.
	 */
	get log(): string {
		return this.row.log ?? "";
	}
	/** The deployment whose image this one redeploys: the revision a rollback went back to, or the preview revision a promote deployed; null for a plain deploy. */
	get rollbackOfDeploymentId(): string | null {
		return this.row.rollbackOfDeploymentId;
	}
	/** What started this deployment, null for one from before triggers were recorded. */
	get trigger(): DeployTrigger | null {
		return this.row.trigger;
	}
	/** Whether this rollback also puts back the target revision's env vars, resources and networking. */
	get restoreConfig(): boolean {
		return this.row.restoreConfig;
	}
	/** The env vars, resources and networking this deploy ran with, null for a deploy recorded before snapshots existed. */
	get configSnapshot(): RevisionConfig | null {
		return this.row.configSnapshot;
	}

	/**
	 * The row for a `load` or API response, with the config snapshot (which
	 * holds the deploy's env vars) swapped for a flag saying whether one exists,
	 * so secrets never reach the browser or an API client.
	 */
	override toJSON(): Deployment & { hasConfigSnapshot: boolean } {
		return {
			...this.row,
			configSnapshot: null,
			hasConfigSnapshot: this.row.configSnapshot !== null,
		};
	}
}
