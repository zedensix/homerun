import { oauthMethod } from "#lib/auth/providers.js";
import { PASSWORD_SIGN_IN } from "#lib/auth/sign-in-methods.js";
import { InstanceSettingsDTO } from "#lib/dto/instance-settings/dto.js";
import { ServiceDTO } from "#lib/dto/service/dto.js";

export const load = async ({ parent }) => {
	await parent();
	const [settings, services] = await Promise.all([
		InstanceSettingsDTO.get(),
		ServiceDTO.list(),
	]);
	const labels = new Map([
		[PASSWORD_SIGN_IN, "Password"],
		...settings
			.toJSON()
			.oauthProviders.map(
				(p) => [oauthMethod(p.name), p.label || p.name] as const,
			),
	]);
	return {
		gatedServices: services
			.filter((svc) => svc.authRequired)
			.map((svc) => ({
				icon: svc.icon,
				id: svc.id,
				methods: svc.authProviders.map(
					(method) => labels.get(method) ?? method,
				),
				name: svc.name,
			})),
	};
};
