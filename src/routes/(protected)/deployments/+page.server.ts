import { deploymentEnvironments } from "#lib/deploy/release-channels.js";
import { historyTrigger } from "#lib/deploy/trigger.js";
import { DeploymentDTO } from "#lib/dto/deployment-dto.js";
import { DeploymentHistoryDTO } from "#lib/dto/deployment-history-dto.js";
import { parseListQuery } from "#lib/server/list-query.js";

export const load = async ({ parent, url }) => {
	const { preferences } = await parent();
	const query = parseListQuery(
		url,
		{ filterKeys: ["status", "trigger", "environment"] },
		preferences.perPage,
	);
	const listing = Promise.all([
		DeploymentHistoryDTO.listPaged(query),
		DeploymentHistoryDTO.statusCounts(query),
	]).then(async ([result, counts]) => {
		const live = await DeploymentHistoryDTO.liveIds([
			...new Set(
				result.items.map((item) => item.deployment.toJSON().serviceId),
			),
		]);
		return {
			counts,
			deployments: result.items.map((item) => {
				const row = item.deployment.toJSON();
				return {
					environment: row.environment,
					errorMessage: row.errorMessage,
					finishedAt: row.finishedAt,
					gitCommit: row.gitCommit,
					gitMessage: row.gitMessage,
					gitRef: row.gitRef,
					health: row.health,
					id: row.id,
					imageRef: row.imageRef,
					live: live.has(row.id),
					ranAt: row.startedAt,
					serviceId: row.serviceId,
					serviceName: item.serviceName,
					startedAt: row.startedAt ?? row.createdAt,
					status: row.status,
					trigger: historyTrigger(row.rollbackOfDeploymentId, row.trigger),
					userName: item.userName,
				};
			}),
			page: result.page,
			perPage: result.perPage,
			total: result.total,
		};
	});
	return {
		environments: deploymentEnvironments(
			await DeploymentDTO.listEnvironments(),
		),
		filtered: query.active,
		listing,
	};
};
