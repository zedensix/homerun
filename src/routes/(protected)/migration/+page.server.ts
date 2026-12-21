import { fail } from "@sveltejs/kit";

import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import { NodeMigrationService } from "#lib/services/node-migration.service.js";

export const load = async () => ({
	overview: await NodeMigrationService.overview(),
});

export const actions = {
	migrate: async ({ request, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const form = await request.formData();
		const targetNodeId = String(form.get("targetNodeId") ?? "");
		const serviceIds = form.getAll("serviceId").map(String).filter(Boolean);
		if (!targetNodeId) {
			return fail(400, { error: "Pick the node to move them to." });
		}
		if (serviceIds.length === 0) {
			return fail(400, { error: "Pick at least one service." });
		}
		const target = await NodeMigrationService.node(targetNodeId).catch(
			() => null,
		);
		if (!target) {
			return fail(400, { error: "That node isn't in the swarm any more." });
		}
		const { jobs, missing } = await NodeMigrationService.enqueueMany(
			serviceIds,
			target,
			locals.user.id,
		);
		if (missing.length > 0) {
			return fail(404, {
				error: "A service was deleted meanwhile, reload the page.",
			});
		}
		return { queued: jobs.length, target: target.hostname };
	},
};
