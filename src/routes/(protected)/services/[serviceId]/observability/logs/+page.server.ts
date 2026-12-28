import { fail } from "@sveltejs/kit";

import { DeploymentDTO } from "#lib/dto/deployment-dto.js";
import { ServiceDTO } from "#lib/dto/service/dto.js";
import { Logger } from "#lib/logger.js";
import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import { LogHistoryService } from "#lib/services/log-history.service.js";

const logger = new Logger("Services");

export const load = async ({ parent, url }) => {
	const { service } = await parent();
	const [history, deployments] = await Promise.all([
		LogHistoryService.view({ serviceId: service.id }, url),
		DeploymentDTO.listForService(service.id, 50),
	]);
	return {
		deployments: deployments.map((dep) => {
			const row = dep.toJSON();
			return {
				createdAt: row.createdAt,
				gitCommit: row.gitCommit,
				id: row.id,
				imageRef: row.imageRef,
			};
		}),
		history,
	};
};

export const actions = {
	resolveOrphan: async ({ params, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const svc = await ServiceDTO.get(params.serviceId);
		if (!svc) {
			return fail(404, { error: "Service not found." });
		}

		await svc.resolveOrphan();
		logger.info(
			`Orphaned container reference cleared: service=${svc.id} user=${locals.user.id}`,
		);
		return { success: true };
	},
};
