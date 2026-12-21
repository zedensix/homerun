import { apiCaller, apiError, readApiBody } from "#lib/server/api/route.js";
import { migrateServicesApiBody } from "#lib/server/validation/api/index.js";
import { NodeMigrationService } from "#lib/services/node-migration.service.js";

export const GET = async ({ locals }) => {
	const caller = apiCaller(locals);
	if ("refused" in caller) {
		return caller.refused;
	}
	return Response.json(await NodeMigrationService.overview());
};

export const POST = async ({ locals, request }) => {
	const caller = apiCaller(locals);
	if ("refused" in caller) {
		return caller.refused;
	}
	const body = await readApiBody(request, migrateServicesApiBody);
	if ("response" in body) {
		return body.response;
	}
	const target = await NodeMigrationService.node(body.data.targetNodeId).catch(
		() => null,
	);
	if (!target) {
		return apiError("No such swarm node.", 404);
	}
	const { jobs, missing } = await NodeMigrationService.enqueueMany(
		body.data.serviceIds,
		target,
		caller.userId,
	);
	if (missing.length > 0) {
		return apiError(`No service ${missing.join(", ")}.`, 404);
	}
	return Response.json({ jobs }, { status: 202 });
};
