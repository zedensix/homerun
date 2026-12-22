import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { config } from "#lib/config.js";
import { RedirectDTO } from "#lib/dto/redirect-dto.js";
import { SiteDTO } from "#lib/dto/site-dto.js";
import { Logger } from "#lib/logger.js";

import { DockerService } from "./docker.service.ts";
import { certResolverFor } from "./docker/cert-resolver.ts";
import { dashboardHostFrom } from "./docker/dashboard.ts";
import {
	SITE_TUNNEL_ADMIN_URL,
	SITE_TUNNEL_ROUTE_FILE,
	SITE_TUNNEL_WIREGUARD_PORT,
	siteTarget,
	siteTunnelRouteConfig,
	siteTunnelToken,
} from "./docker/site-tunnel/container.ts";
import { DomainDnsService } from "./domain/dns.service.ts";

const PUSH_TIMEOUT_MS = 10_000;

/**
 * Homerun's own server for Newt sites: runs the tunnel container while a
 * site exists, routes Newt's control plane on the dashboard's host to it,
 * and hands it the sites, their secrets' hashes and the addresses the
 * proxied redirects reach on each, reading back which sites are connected.
 */
class SiteTunnelServiceClass {
	readonly #logger = new Logger("SiteTunnel");

	/** The tunnel's admin token. */
	#token(): string {
		return siteTunnelToken(config.auth.secret);
	}

	/**
	 * Sends every site and its targets to the tunnel, with the endpoint Newt
	 * dials for WireGuard, then stamps the connected ones as seen.
	 *
	 * @throws When the tunnel can't be reached or refuses the sites.
	 */
	async #push(sites: SiteDTO[]): Promise<void> {
		const redirects = await RedirectDTO.list();
		const targets = new Map<string, Set<string>>();
		for (const row of redirects.map((r) => r.toJSON())) {
			const target = row.siteId ? siteTarget(row.destination) : null;
			if (row.enabled && row.proxy && row.siteId && target) {
				const set = targets.get(row.siteId) ?? new Set<string>();
				set.add(target);
				targets.set(row.siteId, set);
			}
		}
		const ip = await DomainDnsService.publicIp();
		const response = await fetch(`${SITE_TUNNEL_ADMIN_URL}/v1/sites`, {
			body: JSON.stringify({
				endpoint: ip ? `${ip}:${SITE_TUNNEL_WIREGUARD_PORT}` : "",
				sites: sites.map((site) => {
					const row = site.toJSON();
					return {
						newtId: row.id,
						secretHash: row.secretHash,
						targets: [...(targets.get(row.id) ?? [])],
					};
				}),
			}),
			headers: {
				Authorization: `Bearer ${this.#token()}`,
				"Content-Type": "application/json",
			},
			method: "PUT",
			signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
		});
		if (!response.ok) {
			throw new Error(
				`The tunnel answered HTTP ${response.status}: ${await response.text()}`,
			);
		}
		const { connected } = (await response.json()) as { connected: string[] };
		await SiteDTO.markSeen(connected);
	}

	/** Writes or removes the router sending Newt's control plane to the tunnel. */
	async #writeRoute(enabled: boolean): Promise<void> {
		const dir = config.traefik.dynamicConfigDir;
		if (!dir) {
			return;
		}
		const path = join(dir, SITE_TUNNEL_ROUTE_FILE);
		const host = dashboardHostFrom(config.auth.origin ?? null);
		if (!(enabled && host)) {
			await rm(path, { force: true });
			return;
		}
		await mkdir(dir, { recursive: true });
		await writeFile(
			path,
			siteTunnelRouteConfig({
				certResolver: certResolverFor(
					host,
					config.traefik.certResolver,
					config.pangolinEnabled,
					config.traefik.instanceCertNames,
				),
				entrypoint: config.traefik.entrypoint,
				host,
			}),
		);
	}

	/**
	 * Starts, updates or removes the tunnel container and its route to
	 * match the sites, then hands it the sites.
	 *
	 * @throws When a Docker call, the route file or the hand-over fails.
	 */
	async reassert(): Promise<void> {
		const sites = await SiteDTO.list();
		if (sites.length === 0) {
			await this.#writeRoute(false);
			await DockerService.reconcileSiteTunnel(null);
			return;
		}
		await DockerService.reconcileSiteTunnel(this.#token());
		await this.#writeRoute(true);
		await this.#push(sites);
	}

	/**
	 * Hands the tunnel the current sites, or reasserts the container when
	 * it can't be reached (it was removed, or restarted with no sites yet).
	 * Errors are logged, not thrown.
	 */
	async sync(): Promise<void> {
		try {
			const sites = await SiteDTO.list();
			if (sites.length === 0) {
				return;
			}
			await this.#push(sites).catch(async (err: unknown) => {
				this.#logger.debug(
					`Tunnel unreachable, reasserting it: ${String(err)}`,
				);
				await this.reassert();
			});
		} catch (err) {
			this.#logger.warn("Couldn't hand the sites to the tunnel", err);
		}
	}
}

export const SiteTunnelService = new SiteTunnelServiceClass();
