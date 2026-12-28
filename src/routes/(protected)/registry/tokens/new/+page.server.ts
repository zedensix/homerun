import { fail } from "@sveltejs/kit";

import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import { RegistryService } from "#lib/services/registry.service.js";

function reason(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

export const actions = {
	create: async ({ request, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const username = String((await request.formData()).get("username") ?? "")
			.trim()
			.toLowerCase();
		try {
			const created = await RegistryService.createToken(
				username,
				locals.user.id,
			);
			return { created, success: true };
		} catch (error) {
			return fail(400, { error: reason(error) });
		}
	},
};
