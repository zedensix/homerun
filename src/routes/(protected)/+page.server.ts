import { can } from "#lib/auth/permissions.js";
import { DeploymentDTO } from "#lib/dto/deployment-dto.js";
import { ServiceDTO } from "#lib/dto/service/dto.js";
import { ServiceVolumeDTO } from "#lib/dto/service/volume-dto.js";
import { StackDTO } from "#lib/dto/stack-dto.js";
import { StorageVolumeDTO } from "#lib/dto/storage-volume-dto.js";
import { TemplateDTO } from "#lib/dto/template/dto.js";
import { UptimeCheckDTO } from "#lib/dto/uptime-check-dto.js";
import { describeReading } from "#lib/resource/thresholds.js";
import { monitoringRequest } from "#lib/server/monitoring/request.js";
import { CapacityService } from "#lib/services/capacity.service.js";
import { MonitoringService } from "#lib/services/monitoring.service.js";
import { isProbed } from "#lib/services/uptime/probe.js";
import { serviceLabel } from "#lib/ui/formatting.js";
import { SIMPLE_FRONT_PAGE_TEMPLATES } from "#lib/ui/mode.js";

/** Each service's dashboard label, its stack's name in front, keyed by service id. */
async function serviceLabels(
	pending: Promise<ServiceDTO[]>,
): Promise<Map<string, string>> {
	const [services, stacks] = await Promise.all([pending, StackDTO.list()]);
	const stackNames = new Map(stacks.map((s) => [s.id, s.name]));
	return new Map(
		services.map((svc) => [
			svc.id,
			serviceLabel(svc.name, svc.stackId ? stackNames.get(svc.stackId) : null),
		]),
	);
}

/** The front page's one-click templates, in `SIMPLE_FRONT_PAGE_TEMPLATES` order, skipping any this instance doesn't have. */
async function frontPageTemplates() {
	const templates = new Map(
		(await TemplateDTO.list()).map((tmpl) => [tmpl.id, tmpl.toJSON()]),
	);
	return SIMPLE_FRONT_PAGE_TEMPLATES.flatMap((id) => {
		const tmpl = templates.get(id);
		return tmpl
			? [
					{
						category: tmpl.category,
						description: tmpl.description,
						icon: tmpl.icon,
						id: tmpl.id,
						name: tmpl.name,
					},
				]
			: [];
	});
}

/** One row per failing probe of a probed service, newest first : what's down, not a roll-call of what's fine. */
async function uptimeDown(pending: Promise<ServiceDTO[]>) {
	const [services, uptime, serviceNames] = await Promise.all([
		pending,
		UptimeCheckDTO.latest(),
		serviceLabels(pending),
	]);
	const probed = new Set(
		services.filter((svc) => isProbed(svc.toJSON())).map((svc) => svc.id),
	);
	return uptime
		.filter((check) => probed.has(check.serviceId) && !check.ok)
		.map((check) => ({
			detail: check.detail,
			kind: check.kind,
			serviceId: check.serviceId,
			serviceName: serviceNames.get(check.serviceId) ?? "Unknown service",
			target: check.target,
		}));
}

/** Every service whose update check found a newer image, with how its trial run went, newest find first. */
async function availableUpdates(pending: Promise<ServiceDTO[]>) {
	const [services, labels] = await Promise.all([
		pending,
		serviceLabels(pending),
	]);
	return services
		.flatMap((svc) => {
			const check = svc.toJSON().updateCheck;
			if (!check?.available) {
				return [];
			}
			return [
				{
					currentTag: svc.tag,
					foundAt: check.available.foundAt,
					serviceId: svc.id,
					serviceName: labels.get(svc.id) ?? svc.name,
					tag: check.available.tag,
					trialAttempts: check.trial?.attempts ?? null,
					trialStatus: check.trial?.status ?? null,
				},
			];
		})
		.toSorted((a, b) => b.foundAt.localeCompare(a.foundAt));
}

/** The services whose container failed or is gone, with why their last deploy failed. */
async function failingServices(pending: Promise<ServiceDTO[]>) {
	const [services, labels] = await Promise.all([
		pending,
		serviceLabels(pending),
	]);
	const failing = services.filter(
		(svc) => svc.currentStatus === "failed" || svc.currentStatus === "missing",
	);
	return await Promise.all(
		failing.map(async (svc) => {
			const [latest] = await DeploymentDTO.listForService(svc.id, 1);
			return {
				detail: latest?.toJSON().errorMessage ?? null,
				id: svc.id,
				name: labels.get(svc.id) ?? svc.name,
			};
		}),
	);
}

/** The named volumes a service mounts that no backup covers, with who uses them. */
async function unprotectedVolumes() {
	const [volumes, users] = await Promise.all([
		StorageVolumeDTO.list(),
		ServiceVolumeDTO.usersByVolume(),
	]);
	return volumes.flatMap((volume) => {
		const row = volume.toJSON();
		const usedBy = users.get(row.id) ?? [];
		return row.kind === "volume" &&
			!row.backupEnabled &&
			!row.previewServiceId &&
			usedBy.length > 0
			? [
					{
						id: row.id,
						name: row.name,
						usedBy: usedBy.map((user) => user.serviceName),
					},
				]
			: [];
	});
}

export const load = async ({ cookies, locals, parent, url }) => {
	const { uiMode } = await parent();

	const readsServices = can(locals.permissions, "services");
	const services = readsServices
		? ServiceDTO.list()
		: Promise.resolve<ServiceDTO[]>([]);
	const zone = monitoringRequest(url, cookies).zone;

	return {
		availableUpdates: readsServices
			? availableUpdates(services)
			: Promise.resolve([]),
		failing: readsServices ? failingServices(services) : Promise.resolve([]),
		frontPageTemplates:
			uiMode === "simple" && can(locals.permissions, "services", "write")
				? frontPageTemplates()
				: Promise.resolve([]),
		monitoring: services.then((rows) =>
			MonitoringService.forScope(
				{ resources: "host", serviceIds: rows.map((svc) => svc.id) },
				"day",
				zone,
			),
		),
		overCapacity: CapacityService.hardBreaches().then((breaches) =>
			breaches.map(describeReading),
		),
		readsServices,
		readsSettings: can(locals.permissions, "settings"),
		serviceMarks: services.then((rows) =>
			Object.fromEntries(
				rows.map((svc) => [
					svc.id,
					{ icon: svc.icon, image: `${svc.image}:${svc.tag}` },
				]),
			),
		),
		stats: services.then((rows) => ({
			running: rows.filter((s) => s.currentStatus === "running").length,
			totalServices: rows.length,
		})),
		unprotected: can(locals.permissions, "storage")
			? unprotectedVolumes()
			: Promise.resolve([]),
		uptimeDown: readsServices ? uptimeDown(services) : Promise.resolve([]),
	};
};
