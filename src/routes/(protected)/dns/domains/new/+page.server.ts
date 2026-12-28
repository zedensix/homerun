import { config } from "#lib/config.js";
import { DnsConnectionDTO } from "#lib/dto/dns/connection-dto.js";

export const load = async ({ parent }) => {
	await parent();
	return {
		baseDomain: config.baseDomain,
		connections: (await DnsConnectionDTO.list()).map((connection) =>
			connection.summary(),
		),
	};
};
