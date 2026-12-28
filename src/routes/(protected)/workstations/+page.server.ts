import { config } from "#lib/config.js";
import { RemoteHostDTO } from "#lib/dto/remote-host-dto.js";
import { StatSampleDTO } from "#lib/dto/stat-sample-dto.js";
import { WorkstationDTO } from "#lib/dto/workstation/dto.js";
import { BASE_SORTS, sortKeysOf } from "#lib/list/sorts.js";
import { parseListQuery } from "#lib/server/list-query.js";
import { workstationAction } from "#lib/server/workstation/actions.js";
import { workstationHostname } from "#lib/workstation/index.js";

export const load = async ({ parent, url }) => {
	const { preferences, user } = await parent();
	const query = parseListQuery(
		url,
		{ filterKeys: ["state"], sortKeys: sortKeysOf(BASE_SORTS) },
		preferences.perPage,
	);
	const paged = await WorkstationDTO.listPaged(user.id, query);
	const [hosts, samples] = await Promise.all([
		RemoteHostDTO.list(),
		StatSampleDTO.latestPerWorkstation(paged.items.map((ws) => ws.id)),
	]);
	const hostNames = new Map(hosts.map((host) => [host.id, host.name]));
	return {
		filtered: query.active,
		page: paged.page,
		perPage: paged.perPage,
		total: paged.total,
		workstations: paged.items.map((ws) => ({
			...ws.toPublic(),
			hostName: ws.remoteHostId
				? (hostNames.get(ws.remoteHostId) ?? "A removed host")
				: "This server",
			lastRanAt: samples.get(ws.id)?.createdAt ?? null,
			url: `https://${workstationHostname(ws.toPublic(), config.baseDomain)}`,
		})),
	};
};

export const actions = {
	start: ({ locals, request }) => workstationAction(locals, request, "start"),
	stop: ({ locals, request }) => workstationAction(locals, request, "stop"),
};
