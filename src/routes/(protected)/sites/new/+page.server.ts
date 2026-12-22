import { fail } from "@sveltejs/kit";

import { config } from "#lib/config.js";
import { SiteDTO } from "#lib/dto/site-dto.js";
import { Logger } from "#lib/logger.js";
import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import {
	SITE_TUNNEL_WIREGUARD_PORT,
	siteNewtCommand,
} from "#lib/services/docker/site-tunnel/container.js";
import { SiteTunnelService } from "#lib/services/site-tunnel.service.js";

const logger = new Logger("Sites");

export const load = async ({ parent }) => {
	await parent();
	return {
		origin: config.auth.origin ?? null,
		wireguardPort: SITE_TUNNEL_WIREGUARD_PORT,
	};
};

export const actions = {
	create: async ({ request, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const origin = config.auth.origin;
		if (!origin) {
			return fail(400, {
				error:
					"Set the dashboard's address first (Settings → General): Newt connects to it.",
			});
		}
		const name = String((await request.formData()).get("name") ?? "").trim();
		if (!name) {
			return fail(400, { error: "Name the site." });
		}
		if (name.length > 100) {
			return fail(400, { error: "Keep the name under 100 characters." });
		}
		const { secret, site } = await SiteDTO.create(name, locals.user.id);
		const tunnelError = await SiteTunnelService.reassert()
			.then(() => null)
			.catch((err: unknown) => {
				logger.warn("Couldn't start the site tunnel", err);
				return err instanceof Error ? err.message : String(err);
			});
		const { id } = site.view();
		logger.info(`Site created: site=${id} user=${locals.user.id}`);
		return {
			command: siteNewtCommand(id, secret, origin.replace(/\/+$/, "")),
			created: true,
			id,
			secret,
			tunnelError,
		};
	},
};
