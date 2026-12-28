import { error } from "@sveltejs/kit";

import { DnsConnectionDTO } from "#lib/dto/dns/connection-dto.js";
import { DNS_PROVIDERS } from "#lib/services/dns-providers/index.js";

export const load = async ({ params, parent }) => {
	await parent();
	const connection = await DnsConnectionDTO.get(params.connectionId);
	if (!connection) {
		error(404, "That DNS provider isn't connected.");
	}
	return {
		connection: connection.summary(),
		providers: DNS_PROVIDERS.map(({ docsUrl, fields, id, name }) => ({
			docsUrl,
			fields,
			id,
			name,
		})),
	};
};
