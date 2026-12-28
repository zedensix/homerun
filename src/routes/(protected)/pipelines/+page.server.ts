import { PipelineRunDTO } from "#lib/dto/pipeline-run-dto.js";
import {
	PIPELINE_FILTER_KEYS,
	PIPELINE_SORT_KEYS,
} from "#lib/pipelines/list.js";
import { parseListQuery } from "#lib/server/list-query.js";
import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import { PipelineService } from "#lib/services/pipeline.service.js";

export const load = async ({ parent, url }) => {
	const { preferences } = await parent();
	const query = parseListQuery(
		url,
		{ filterKeys: PIPELINE_FILTER_KEYS, sortKeys: PIPELINE_SORT_KEYS },
		preferences.perPage,
	);
	return {
		listing: Promise.all([
			PipelineRunDTO.list(null, query),
			PipelineRunDTO.statusCounts(null, query),
		]).then(([page, counts]) => ({ ...page, counts })),
		overview: await PipelineService.globalOverview(),
		searched: query.active,
	};
};

export const actions = {
	syncAll: async ({ locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const jobIds = await PipelineService.enqueueSyncAll(locals.user.id);
		return { jobId: jobIds[0] ?? null, queued: jobIds.length };
	},
};
