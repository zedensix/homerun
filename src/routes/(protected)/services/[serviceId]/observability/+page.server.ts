import { rangeStart } from "#lib/monitoring/ranges.js";
import { monitoringRequest } from "#lib/server/monitoring/request.js";
import { serviceActivity } from "#lib/server/service/activity.js";
import { MonitoringService } from "#lib/services/monitoring.service.js";

export const load = async ({ cookies, params, url }) => {
	const { range, zone } = monitoringRequest(url, cookies);
	const [monitoring, activity] = await Promise.all([
		MonitoringService.forService(params.serviceId, range, zone),
		serviceActivity(params.serviceId, rangeStart(range, new Date(), zone)),
	]);
	return { activity, monitoring, zone };
};
