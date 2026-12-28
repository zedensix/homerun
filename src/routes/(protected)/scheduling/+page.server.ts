import { filterSchedules } from "#lib/scheduling/entries.js";
import { ScheduleService } from "#lib/services/schedule.service.js";

export const load = async ({ parent, url }) => {
	await parent();
	const all = await ScheduleService.list();
	return {
		...filterSchedules(
			all,
			url.searchParams.get("q") ?? "",
			url.searchParams.get("status") ?? "",
		),
		total: all.length,
	};
};
