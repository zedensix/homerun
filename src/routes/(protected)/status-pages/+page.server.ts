import { ServiceDTO } from "#lib/dto/service/dto.js";
import { StatusPageDTO } from "#lib/dto/status-page-dto.js";
import { UptimeCheckDTO } from "#lib/dto/uptime-check-dto.js";
import { dashboardOrigin } from "#lib/server/canonical-origin.js";
import { historyStart, serviceHistories } from "#lib/status/history.js";

export const load = async ({ parent, request, url }) => {
	await parent();

	const [pages, services, latest] = await Promise.all([
		StatusPageDTO.list(),
		ServiceDTO.list(),
		UptimeCheckDTO.latest(),
	]);
	const health = new Map<string, boolean>();
	for (const check of latest) {
		health.set(
			check.serviceId,
			(health.get(check.serviceId) ?? true) && check.ok,
		);
	}
	const withHealth = <T extends { id: string }>(service: T) => ({
		...service,
		healthy: health.get(service.id),
	});
	const ids = services.map((service) => service.id);
	const now = new Date();

	return {
		dashboardOrigin: dashboardOrigin(request, url),
		histories: UptimeCheckDTO.daily(ids, historyStart(now)).then((rows) =>
			serviceHistories(ids, rows, now),
		),
		pages: await Promise.all(
			pages.map(async (page) => ({
				...page.toJSON(),
				services: (await page.members()).map(withHealth),
			})),
		),
		services: services.map(({ id, name }) => withHealth({ id, name })),
	};
};
