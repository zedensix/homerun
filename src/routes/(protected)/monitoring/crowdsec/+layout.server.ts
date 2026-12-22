import { resolve } from "$app/paths";
import { redirect } from "@sveltejs/kit";

import { can } from "#lib/auth/permissions.js";
import { InstanceSettingsDTO } from "#lib/dto/instance-settings/dto.js";
import { crowdsecCredentialsOf } from "#lib/services/crowdsec.service.js";

export const load = async ({ locals, parent }) => {
	await parent();
	if (!can(locals.permissions, "settings", "read")) {
		throw redirect(302, resolve("/(protected)/monitoring"));
	}
	return {
		canWrite: can(locals.permissions, "settings", "write"),
		crowdsecConfigured: Boolean(
			crowdsecCredentialsOf(await InstanceSettingsDTO.get()),
		),
	};
};
