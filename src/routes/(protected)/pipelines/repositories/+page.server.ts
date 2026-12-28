import {
	PipelineService,
	STATS_WINDOW_DAYS,
} from "#lib/services/pipeline.service.js";

export const load = async ({ parent }) => {
	await parent();
	return {
		overview: await PipelineService.globalOverview(),
		windowDays: STATS_WINDOW_DAYS,
	};
};
