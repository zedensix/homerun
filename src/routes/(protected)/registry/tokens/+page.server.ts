import { fail } from "@sveltejs/kit";

import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import { RegistryService } from "#lib/services/registry.service.js";

function reason(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

export const load = async () => {
	const tokens = await RegistryService.listTokens();
	return { tokens: tokens.map((token) => token.toJSON()) };
};

export const actions = {
	revoke: async ({ request, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const id = String((await request.formData()).get("id") ?? "");
		try {
			await RegistryService.revokeToken(id);
			return { success: true };
		} catch (error) {
			return fail(400, { error: reason(error) });
		}
	},
};
