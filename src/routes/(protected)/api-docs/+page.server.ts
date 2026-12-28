import { buildOpenApiDocument } from "#lib/openapi/build.js";
import {
	endpointGroups,
	endpointReference,
	type OpenApiDocument,
} from "#lib/openapi/reference.js";
import { browserOrigin } from "#lib/server/canonical-origin.js";

const FIRST_ENDPOINT = "get_services";

export const load = ({ request, url }) => {
	const document = buildOpenApiDocument(
		browserOrigin(request, url),
	) as unknown as OpenApiDocument;
	return {
		endpoint:
			endpointReference(document, url.searchParams.get("endpoint") ?? "") ??
			endpointReference(document, FIRST_ENDPOINT),
		groups: endpointGroups(document),
	};
};
