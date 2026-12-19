import { ServiceDTO } from "#lib/dto/service/dto.js";
import { isDeployed } from "#lib/service/state.js";
import { DockerService } from "#lib/services/docker.service.js";
import { ServiceLifecycleService } from "#lib/services/service/lifecycle.service.js";

export const GET = async ({ params, locals }) => {
	if (!locals.user) {
		return new Response("Unauthorized", { status: 401 });
	}

	const svc = await ServiceDTO.get(params.serviceId);
	if (!svc) {
		return new Response("Not found", { status: 404 });
	}
	if (!isDeployed(svc)) {
		return new Response("This service hasn't been deployed yet.", {
			status: 400,
		});
	}

	const stream = svc.swarmServiceId
		? await DockerService.streamSwarmServiceLogs(svc.swarmServiceId)
		: await ServiceLifecycleService.streamLogs(svc.containerId as string);
	return new Response(stream, {
		headers: {
			"Cache-Control": "no-store",
			"Content-Type": "text/plain; charset=utf-8",
		},
	});
};
