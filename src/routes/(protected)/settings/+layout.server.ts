import { resolve } from "$app/paths";
import { redirect } from "@sveltejs/kit";

import { envDefaultsForDisplay } from "#lib/config.js";
import { InstanceSettingsDTO } from "#lib/dto/instance-settings/dto.js";

const FIELD_TAB: Record<string, string> = {
	authCheckUrl: "",
	authCrossSubdomainCookies: "",
	baseDomain: "",
	dockerNetworkName: "docker",
	dockerSocketPath: "docker",
	smtpFrom: "email",
	smtpHost: "email",
	smtpPassword: "email",
	smtpPort: "email",
	smtpUser: "email",
	traefikDynamicConfigDir: "networking",
};

export const load = async ({ url }) => {
	const highlightParam = url.searchParams.get("highlight") ?? "";
	const highlightFields = highlightParam.split(",").filter(Boolean);
	const targetTab =
		highlightFields.length > 0 ? FIELD_TAB[highlightFields[0]] : undefined;

	if (targetTab && url.pathname === resolve("settings")) {
		throw redirect(
			303,
			`${resolve("settings")}/${targetTab}?highlight=${highlightParam}`,
		);
	}

	const settings = await InstanceSettingsDTO.get();

	return {
		envDefaults: envDefaultsForDisplay(),
		settings: settings.toJSON(),
	};
};
