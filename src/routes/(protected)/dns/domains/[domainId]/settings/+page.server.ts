import { error } from "@sveltejs/kit";

import { config } from "#lib/config.js";
import { DnsConnectionDTO } from "#lib/dto/dns/connection-dto.js";
import { DomainDTO } from "#lib/dto/domain-dto.js";
import { DomainDnsService } from "#lib/services/domain/dns.service.js";

export const load = async ({ params, parent }) => {
	await parent();
	const domain = await DomainDTO.get(params.domainId);
	if (!domain) {
		error(404, "That domain isn't added.");
	}
	return {
		baseDomain: config.baseDomain,
		connections: (await DnsConnectionDTO.list()).map((connection) =>
			connection.summary(),
		),
		domain: domain.toJSON(),
		target: await DomainDnsService.targetOf(domain),
	};
};
