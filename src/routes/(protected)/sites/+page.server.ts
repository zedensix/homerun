import { fail } from "@sveltejs/kit";

import { RedirectDTO } from "#lib/dto/redirect-dto.js";
import { SiteDTO } from "#lib/dto/site-dto.js";
import { Logger } from "#lib/logger.js";
import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import {
	redirectHost,
	RedirectService,
} from "#lib/services/redirect.service.js";
import { SiteTunnelService } from "#lib/services/site-tunnel.service.js";

const logger = new Logger("Sites");

export const load = async ({ parent }) => {
	await parent();
	const [sites, redirects] = await Promise.all([
		SiteDTO.list(),
		RedirectDTO.list(),
	]);
	const counts = new Map<string, number>();
	for (const row of redirects.map((r) => r.toJSON())) {
		if (row.siteId) {
			counts.set(row.siteId, (counts.get(row.siteId) ?? 0) + 1);
		}
	}
	return {
		sites: sites.map((site) => ({
			...site.view(),
			redirects: counts.get(site.view().id) ?? 0,
		})),
	};
};

export const actions = {
	delete: async ({ request, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const siteId = (await request.formData()).get("siteId");
		if (typeof siteId !== "string" || !siteId) {
			return fail(400, { error: "Missing site id." });
		}
		const found = await SiteDTO.get(siteId);
		if (!found) {
			return fail(404, { error: "Site not found." });
		}
		const hosts = (await RedirectDTO.list())
			.map((r) => r.toJSON())
			.filter((row) => row.siteId === siteId)
			.map((row) => redirectHost(row.source))
			.filter((host): host is string => host !== null);
		await found.delete();
		await RedirectService.sync(hosts);
		await SiteTunnelService.reassert().catch((err: unknown) => {
			logger.warn("Couldn't update the site tunnel", err);
		});
		logger.info(`Site deleted: site=${siteId} user=${locals.user.id}`);
		return { success: true };
	},
};
