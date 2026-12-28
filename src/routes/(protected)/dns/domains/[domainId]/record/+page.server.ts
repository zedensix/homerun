import { error } from "@sveltejs/kit";

import { DomainDTO } from "#lib/dto/domain-dto.js";
import { DomainDnsService } from "#lib/services/domain/dns.service.js";

export const load = async ({ params, parent, url }) => {
	await parent();
	const domain = await DomainDTO.get(params.domainId);
	if (!domain?.connectionId) {
		error(404, "That domain isn't linked to a DNS provider.");
	}
	const recordId = url.searchParams.get("id");
	if (!recordId) {
		return { domain: domain.toJSON(), record: null };
	}
	const records = await DomainDnsService.records(domain).catch(
		(cause: unknown) =>
			error(
				503,
				`The records can't be read: ${cause instanceof Error ? cause.message : String(cause)}`,
			),
	);
	const record = records.find((candidate) => candidate.id === recordId);
	if (!record) {
		error(404, "That record doesn't exist any more.");
	}
	return { domain: domain.toJSON(), record };
};
