import { rebaseOnOrigin } from "#lib/auth/oidc-provider.js";
import { config } from "#lib/config.js";
import { auth } from "#lib/services/auth/index.js";

export const GET = async ({ request }) =>
	await auth.handler(
		config.auth.origin ? rebaseOnOrigin(request, config.auth.origin) : request,
	);
