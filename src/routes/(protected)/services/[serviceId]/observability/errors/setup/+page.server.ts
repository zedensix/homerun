import { resolve } from "$app/paths";
import { redirect } from "@sveltejs/kit";

import { ErrorProjectDTO } from "#lib/dto/error/project-dto.js";
import { ErrorSourceMapDTO } from "#lib/dto/error/source-map-dto.js";
import {
	ErrorTrackingService,
	EVENTS_KEPT_PER_ISSUE,
	EVENTS_PER_MINUTE,
	RETENTION_DAYS,
} from "#lib/services/error/tracking.service.js";

export const load = async ({ parent, url }) => {
	const { service } = await parent();
	const project = service.previewParentId
		? null
		: await ErrorProjectDTO.getForService(service.id);
	if (!project) {
		redirect(
			302,
			resolve("/(protected)/services/[serviceId]/observability/errors", {
				serviceId: service.id,
			}),
		);
	}
	const [dsns, sourceMaps] = await Promise.all([
		ErrorTrackingService.dsns(project.toJSON(), url.origin),
		ErrorSourceMapDTO.releases(service.id),
	]);
	return {
		dsns,
		limits: {
			eventsKept: EVENTS_KEPT_PER_ISSUE,
			eventsPerMinute: EVENTS_PER_MINUTE,
			retentionDays: RETENTION_DAYS,
		},
		project: project.toJSON(),
		sourceMaps,
	};
};
