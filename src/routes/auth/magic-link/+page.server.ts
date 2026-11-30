import {
	REDIRECT_TO_PARAM,
	safeRedirectTarget,
} from "#lib/auth/redirect-target.js";
import { gatedAppFor } from "#lib/server/gate/app-return.js";
import { magicLinkEmail } from "#lib/services/email/sign-in.js";

export const load = async ({ url }) => {
	const token = url.searchParams.get("token") ?? "";
	const redirectTo = safeRedirectTarget(
		url.searchParams.get(REDIRECT_TO_PARAM),
	);
	return {
		appName: (await gatedAppFor(redirectTo))?.name ?? null,
		email: token ? await magicLinkEmail(token) : null,
		redirectTo,
		token,
	};
};
