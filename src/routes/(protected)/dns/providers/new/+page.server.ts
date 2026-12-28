import { DNS_PROVIDERS } from "#lib/services/dns-providers/index.js";

export const load = async ({ parent }) => {
	await parent();
	return {
		providers: DNS_PROVIDERS.map(({ docsUrl, fields, id, name }) => ({
			docsUrl,
			fields,
			id,
			name,
		})),
	};
};
