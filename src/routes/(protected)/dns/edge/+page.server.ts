import { fail } from "@sveltejs/kit";

import { InstanceSettingsDTO } from "#lib/dto/instance-settings/dto.js";
import { redirectToSignIn } from "#lib/server/sign-in-redirect.js";
import { DomainDnsService } from "#lib/services/domain/dns.service.js";
import { EdgeMoveService } from "#lib/services/edge-move.service.js";

/** The action's failure message from a thrown error. */
function failure(err: unknown, fallback: string) {
	return fail(400, { error: err instanceof Error ? err.message : fallback });
}

export const load = async () => {
	const [domains, hosts, publicIp, settings] = await Promise.all([
		EdgeMoveService.domains(),
		EdgeMoveService.hosts(),
		DomainDnsService.publicIp(),
		InstanceSettingsDTO.get(),
	]);
	return {
		domains,
		hosts,
		pangolin: settings.pangolinConfigured,
		publicIp,
	};
};

export const actions = {
	remap: async ({ request, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const form = await request.formData();
		try {
			const lines = await EdgeMoveService.remap(
				String(form.get("domainId") ?? ""),
			);
			return { done: lines.join("; ") || "Nothing to change." };
		} catch (err) {
			return failure(err, "Couldn't remap the domain.");
		}
	},
	move: async ({ request, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const hostnames = (await request.formData())
			.getAll("hostname")
			.map(String)
			.filter(Boolean);
		if (hostnames.length === 0) {
			return fail(400, { error: "Pick at least one hostname." });
		}
		try {
			const refused = await EdgeMoveService.start(hostnames);
			const started = hostnames.length - refused.length;
			return {
				done: [
					`${started} ${started === 1 ? "hostname" : "hostnames"} getting their certificate, checked through the public address, then moved.`,
					...refused,
				].join(" "),
			};
		} catch (err) {
			return failure(err, "Couldn't start the move.");
		}
	},
	back: async ({ request, locals }) => {
		if (!locals.user) {
			redirectToSignIn();
		}
		const hostnames = (await request.formData())
			.getAll("hostname")
			.map(String)
			.filter(Boolean);
		if (hostnames.length === 0) {
			return fail(400, { error: "Pick at least one hostname." });
		}
		try {
			return { done: (await EdgeMoveService.back(hostnames)).join("; ") };
		} catch (err) {
			return failure(err, "Couldn't move them back.");
		}
	},
};
