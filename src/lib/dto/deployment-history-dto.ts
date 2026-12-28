import {
	and,
	count,
	desc,
	eq,
	inArray,
	isNotNull,
	isNull,
	ne,
	or,
	type SQL,
	sql,
} from "drizzle-orm";

import { DEPLOY_TRIGGERS } from "#lib/deploy/trigger.js";
import { db } from "#lib/server/db/lib.js";
import { deployment, service, user } from "#lib/server/db/schema.js";
import {
	type ListQuery,
	narrowFilter,
	type PagedResult,
	searchCondition,
} from "#lib/server/list-query.js";
import type { ContainerStatus } from "#lib/types.js";

import { DeploymentDTO } from "./deployment-dto";

const DEPLOYMENT_STATUSES: readonly ContainerStatus[] = [
	"pending",
	"pulling",
	"starting",
	"running",
	"stopped",
	"failed",
];

export interface DeploymentHistoryRow {
	deployment: DeploymentDTO;
	serviceName: string;
	serviceSlug: string;
	userName: string | null;
}

/** What a history query asks for, as conditions over `deployment` joined to its service. */
function historyConditions(query: Pick<ListQuery, "filters" | "q">): SQL[] {
	const conditions: SQL[] = [];
	const search = searchCondition(query.q, [
		service.name,
		service.slug,
		deployment.imageRef,
		deployment.gitRef,
		deployment.gitCommit,
		deployment.gitMessage,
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
	return conditions;
}

/** Every deployment across all services, as the deployment history page reads it. */
class DeploymentHistoryDTOClass {
	/**
	 * One page of every deployment across all services, newest first, for the
	 * deployment history page. Searches service name/slug, image, git ref and
	 * commit and the error; filters on `status` and `trigger` (`rollback`
	 * matches any deploy with a rollback target, the others the recorded
	 * trigger).
	 */
	async listPaged(
		query: ListQuery,
	): Promise<PagedResult<DeploymentHistoryRow>> {
		const where = and(...historyConditions(query));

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
				deployment: DeploymentDTO.fromRow(r.row),
				serviceName: r.serviceName,
				serviceSlug: r.serviceSlug,
				userName: r.userName,
			})),
			page: query.page,
			perPage: query.perPage,
			total: totals[0]?.total ?? 0,
		};
	}

	/** How many deployments a history query matches in all, still going out and failed, whatever its own `status` filter says. */
	async statusCounts(
		query: Pick<ListQuery, "filters" | "q">,
	): Promise<{ failed: number; inProgress: number; total: number }> {
		const rows = await db
			.select({ status: deployment.status, total: count() })
			.from(deployment)
			.innerJoin(service, eq(deployment.serviceId, service.id))
			.where(
				and(
					...historyConditions({
						filters: { ...query.filters, status: [] },
						q: query.q,
					}),
				),
			)
			.groupBy(deployment.status);
		const sum = (statuses: ContainerStatus[]) =>
			rows
				.filter((row) => statuses.includes(row.status))
				.reduce((total, row) => total + row.total, 0);
		return {
			failed: sum(["failed"]),
			inProgress: sum(["pending", "pulling", "starting"]),
			total: rows.reduce((total, row) => total + row.total, 0),
		};
	}

	/** The deployment each of these services runs now, one per environment: the newest that went out and wasn't replaced. */
	async liveIds(serviceIds: string[]): Promise<Set<string>> {
		if (serviceIds.length === 0) {
			return new Set();
		}
		const rows = await db
			.selectDistinctOn([deployment.serviceId, deployment.environment], {
				id: deployment.id,
			})
			.from(deployment)
			.where(
				and(
					inArray(deployment.serviceId, serviceIds),
					inArray(deployment.status, ["running", "stopped"]),
				),
			)
			.orderBy(
				deployment.serviceId,
				deployment.environment,
				desc(deployment.createdAt),
			);
		return new Set(rows.map((row) => row.id));
	}
}

export const DeploymentHistoryDTO = new DeploymentHistoryDTOClass();
