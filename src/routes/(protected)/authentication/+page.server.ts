import { fail } from "@sveltejs/kit";

import { oauthMethod } from "#lib/auth/providers.js";
import {
	PASSKEY_SIGN_IN,
	PASSWORD_SIGN_IN,
} from "#lib/auth/sign-in-methods.js";
import { isSmtpEnabled } from "#lib/config.js";
import { InstanceSettingsDTO } from "#lib/dto/instance-settings/dto.js";
import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import { checkbox } from "#lib/server/validation/instance-settings-form.js";
import {
	OauthProviderConfigError,
	OauthProviderConfigService,
} from "#lib/services/oauth/provider-config.service.js";

const PREFERRED_FIELD_PREFIX = "preferred:";

export const load = async ({ parent }) => {
	await parent();
	const settings = await InstanceSettingsDTO.get();
	const providers = settings.toJSON().oauthProviders;
	return {
		emailSignIn: settings.emailSignIn,
		preferredSignInMethods: settings.preferredSignInMethods,
		providers: providers.map((p) => ({
			discoveryUrl: p.discoveryUrl,
			enabled: p.enabled,
			label: p.label || p.name,
			name: p.name,
		})),
		securityPolicy: settings.securityPolicy,
		signInMethods: [
			{ label: "Password", method: PASSWORD_SIGN_IN },
			{
				hint: "Asks for one as soon as the sign-in page opens",
				label: "Passkey",
				method: PASSKEY_SIGN_IN,
			},
			...providers
				.filter((p) => p.enabled)
				.map((p) => ({
					hint: "Sends accounts linked to it straight there once they enter their email",
					label: p.label || p.name,
					method: oauthMethod(p.name),
				})),
		],
		smtpEnabled: isSmtpEnabled(),
	};
};

export const actions = {
	emailSignIn: async ({ locals, request }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const formData = await request.formData();
		const settings = await InstanceSettingsDTO.get();
		await settings.updateEmailSignIn({
			emailOtp: checkbox(formData, "emailOtp"),
			magicLink: checkbox(formData, "magicLink"),
		});
		return { saved: true };
	},
	preferredSignIn: async ({ locals, request }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const formData = await request.formData();
		const settings = await InstanceSettingsDTO.get();
		await settings.updatePreferredSignInMethods(
			[...formData.keys()]
				.filter((key) => key.startsWith(PREFERRED_FIELD_PREFIX))
				.filter((key) => formData.get(key) === "on")
				.map((key) => key.slice(PREFERRED_FIELD_PREFIX.length)),
		);
		return { saved: true };
	},
	setProviderEnabled: async ({ locals, request }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const formData = await request.formData();
		try {
			await OauthProviderConfigService.update(
				String(formData.get("name") ?? ""),
				{ enabled: formData.get("enabled") === "true" },
				locals.user.id,
			);
		} catch (err) {
			if (err instanceof OauthProviderConfigError) {
				return fail(400, { error: err.message });
			}
			throw err;
		}
		return { saved: true };
	},
	securityPolicy: async ({ locals, request }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const formData = await request.formData();
		const settings = await InstanceSettingsDTO.get();
		await settings.updateSecurityPolicy({
			requirePasskey: checkbox(formData, "requirePasskey"),
			requireTwoFactor: checkbox(formData, "requireTwoFactor"),
		});
		return { saved: true };
	},
};
