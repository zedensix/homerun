import { rm, writeFile } from "node:fs/promises";
import { request } from "node:https";
import { join } from "node:path";

import { config } from "#lib/config.js";
import { DomainDTO } from "#lib/dto/domain-dto.js";
import { EdgeMoveDTO } from "#lib/dto/edge-move-dto.js";
import { InstanceSettingsDTO } from "#lib/dto/instance-settings/dto.js";
import { Logger } from "#lib/logger.js";
import { coreHosts, hostnameOwner } from "#lib/server/hostname-owner.js";
import {
	challengeDomainFor,
	DNS_CHALLENGE_RESOLVER,
} from "#lib/traefik/acme-dns.js";

import { normalizeName } from "./dns-providers/http.ts";
import { DomainDnsService } from "./domain/dns.service.ts";
import { hasWildcard, remapHosts } from "./domain/remap.ts";
import { PangolinService } from "./pangolin.service.ts";

const logger = new Logger("EdgeMove");

export const EDGE_ROUTE_FILE = "homerun-edge.yml";

const EDGE_HEADER = "X-Homerun-Edge";

const GIVE_UP_MS = 15 * 60_000;

const PROBE_TIMEOUT_MS = 10_000;

const CERT_PENDING_CODES = new Set([
	"DEPTH_ZERO_SELF_SIGNED_CERT",
	"ERR_TLS_CERT_ALTNAME_INVALID",
	"SELF_SIGNED_CERT_IN_CHAIN",
	"UNABLE_TO_VERIFY_LEAF_SIGNATURE",
]);

export type EdgePhase = "direct" | "pangolin" | "preparing";

export interface EdgeHostView {
	domain: string | null;
	error: string | null;
	hostname: string;
	owner: string | null;
	phase: EdgePhase;
}

export interface EdgeDomainView {
	hosts: string[];
	id: string;
	name: string;
	wildcard: boolean;
}

/**
 * Traefik's dynamic configuration asking a certificate for each of
 * `hostnames` through the DNS challenge, with routers no request ever
 * matches: once issued, the certificate serves the hostname's real router,
 * whatever owns it, with no redeploy. Null when there's nothing to ask for.
 */
export function edgeCertConfig(
	hostnames: string[],
	entrypoint: string,
): string | null {
	if (hostnames.length === 0) {
		return null;
	}
	const routers = Object.fromEntries(
		hostnames.map((host) => [
			`homerun-edge-${host.replaceAll(/[^a-z0-9]/g, "-")}`,
			{
				entryPoints: [entrypoint],
				priority: 1,
				rule: `Host(\`${host}\`) && Header(\`${EDGE_HEADER}\`, \`certificate\`)`,
				service: "noop@internal",
				tls: {
					certResolver: DNS_CHALLENGE_RESOLVER,
					domains: [{ main: host }],
				},
			},
		]),
	);
	return JSON.stringify({ http: { routers } }, null, 2);
}

/**
 * Asks `https://<hostname>/` through `ip` the way a visitor will once its
 * record points there: the certificate must be valid for the hostname and
 * the answer free of a server error.
 *
 * @returns Null when it passes, else why not.
 */
export function probeThrough(
	ip: string,
	hostname: string,
): Promise<string | null> {
	return new Promise((resolve) => {
		const req = request(
			{
				headers: { host: hostname, "user-agent": "Homerun edge check" },
				host: ip,
				method: "GET",
				path: "/",
				port: 443,
				servername: hostname,
				timeout: PROBE_TIMEOUT_MS,
			},
			(res) => {
				res.resume();
				const status = res.statusCode ?? 0;
				resolve(status < 500 ? null : `answered HTTP ${status} through ${ip}`);
			},
		);
		req.on("timeout", () => {
			req.destroy(new Error(`no answer through ${ip}`));
		});
		req.on("error", (err: NodeJS.ErrnoException) => {
			resolve(
				CERT_PENDING_CODES.has(err.code ?? "")
					? "Waiting for Traefik to get its certificate, a minute or two"
					: err.message,
			);
		});
		req.end();
	});
}

/**
 * Moves hostnames from Pangolin to this server's own public address one at a
 * time. A domain is first remapped to a record per hostname without its
 * wildcard; then each hostname gets its certificate while Pangolin still
 * serves it, is checked through the public address, and only then has its
 * record moved. Moving it back points the record at the domain's target
 * again; Pangolin's resource never went away, so that's immediate.
 */
class EdgeMoveServiceClass {
	/** The domains linked to a DNS provider, with whether their wildcard is still there and the hostnames a remap would give a record. */
	async domains(): Promise<EdgeDomainView[]> {
		const served = await this.#servedHosts();
		const linked = (await DomainDTO.list()).filter(
			(domain) => domain.toJSON().connectionId && domain.zone(),
		);
		return await Promise.all(
			linked.map(async (domain) => {
				const records = await DomainDnsService.records(domain).catch(() => []);
				return {
					hosts: remapHosts(domain.name, served, records),
					id: domain.id,
					name: domain.name,
					wildcard: hasWildcard(domain.name, records),
				};
			}),
		);
	}

	/** Every hostname Pangolin or Homerun serves, with how far it moved and what in Homerun routes it. */
	async hosts(): Promise<EdgeHostView[]> {
		const [served, moves, domains] = await Promise.all([
			this.#servedHosts(),
			EdgeMoveDTO.list(),
			DomainDTO.list(),
		]);
		const names = [
			...new Set([...served, ...moves.map((move) => move.hostname)]),
		].sort();
		return await Promise.all(
			names.map(async (hostname) => {
				const move = moves.find((row) => row.hostname === hostname);
				const domain = domains.find(
					(candidate) =>
						hostname === candidate.name ||
						hostname.endsWith(`.${candidate.name}`),
				);
				return {
					domain: domain?.name ?? null,
					error: move?.error ?? null,
					hostname,
					owner: await hostnameOwner(hostname),
					phase: move?.phase ?? "pangolin",
				};
			}),
		);
	}

	/**
	 * Gives every hostname under the domain its own record and drops the
	 * wildcard (see `DomainDnsService.remapWithoutWildcard`).
	 *
	 * @returns One line per change.
	 * @throws When the domain doesn't exist or isn't linked to a zone.
	 */
	async remap(domainId: string): Promise<string[]> {
		const domain = await DomainDTO.get(domainId);
		if (!domain) {
			throw new Error("That domain doesn't exist.");
		}
		return await DomainDnsService.remapWithoutWildcard(
			domain,
			await this.#servedHosts(),
		);
	}

	/**
	 * Starts moving `hostnames`: each needs a route in Homerun and a domain
	 * with the DNS challenge, so its certificate can be had while Pangolin
	 * still serves it.
	 *
	 * @returns Why each refused hostname was left alone.
	 */
	async start(hostnames: string[]): Promise<string[]> {
		const refused: string[] = [];
		const accepted: string[] = [];
		for (const raw of hostnames) {
			const hostname = normalizeName(raw);
			// oxlint-disable-next-line no-await-in-loop -- a handful of hostnames
			if (!(await hostnameOwner(hostname))) {
				refused.push(
					`${hostname}: nothing in Homerun routes it, create its service or redirect first`,
				);
			} else if (
				!challengeDomainFor(hostname, config.traefik.dnsChallengeDomains)
			) {
				refused.push(
					`${hostname}: its domain doesn't issue certificates through the DNS challenge`,
				);
			} else {
				accepted.push(hostname);
			}
		}
		await EdgeMoveDTO.start(accepted);
		await this.#writeCertFile();
		logger.info(`Moving off Pangolin: ${accepted.join(", ") || "nothing"}`);
		return refused;
	}

	/**
	 * Points `hostnames` back at their domain's target, through Pangolin
	 * again, and stops asking for their certificate.
	 *
	 * @returns One line per hostname.
	 */
	async back(hostnames: string[]): Promise<string[]> {
		const lines: string[] = [];
		for (const hostname of hostnames.map(normalizeName)) {
			// oxlint-disable-next-line no-await-in-loop -- one provider call at a time
			const line = await DomainDnsService.pointHost(hostname, false).catch(
				(err: unknown) => (err instanceof Error ? err.message : String(err)),
			);
			lines.push(`${hostname}: ${line}`);
		}
		await EdgeMoveDTO.remove(hostnames);
		await this.#writeCertFile();
		logger.info(`Back through Pangolin: ${lines.join("; ")}`);
		return lines;
	}

	/**
	 * Checks every hostname still preparing through the public address and
	 * moves the record of each one that passes; one that keeps failing for
	 * fifteen minutes is left with its last error until moved again.
	 */
	async advance(): Promise<void> {
		const preparing = (await EdgeMoveDTO.list()).filter(
			(move) =>
				move.phase === "preparing" &&
				Date.now() - move.startedAt.getTime() < GIVE_UP_MS,
		);
		if (preparing.length === 0) {
			return;
		}
		const ip = await DomainDnsService.publicIp();
		if (!ip) {
			return;
		}
		for (const move of preparing) {
			// oxlint-disable-next-line no-await-in-loop -- one probe and provider call at a time
			const problem = await probeThrough(ip, move.hostname);
			if (problem) {
				// oxlint-disable-next-line no-await-in-loop -- see above
				await EdgeMoveDTO.update(move.hostname, "preparing", problem);
				continue;
			}
			// oxlint-disable-next-line no-await-in-loop -- see above
			const moved = await DomainDnsService.pointHost(move.hostname, true).then(
				(line) => ({ error: null, line }),
				(err: unknown) => ({
					error: err instanceof Error ? err.message : String(err),
					line: null,
				}),
			);
			// oxlint-disable-next-line no-await-in-loop -- see above
			await EdgeMoveDTO.update(
				move.hostname,
				moved.error ? "preparing" : "direct",
				moved.error,
			);
			logger.info(
				`${move.hostname}: ${moved.error ?? `moved off Pangolin (${moved.line})`}`,
			);
		}
	}

	/** Points the hostnames already moved at the current public address, after it changed. */
	async repointDirect(): Promise<void> {
		const direct = (await EdgeMoveDTO.list()).filter(
			(move) => move.phase === "direct",
		);
		for (const move of direct) {
			// oxlint-disable-next-line no-await-in-loop -- one provider call at a time
			await DomainDnsService.pointHost(move.hostname, true).catch(
				(err: unknown) => {
					logger.warn(`Couldn't move ${move.hostname} to the new address`, err);
				},
			);
		}
	}

	/** Every hostname Pangolin serves, Pangolin's own API and Newt endpoint, plus Homerun's own hosts, lowercased. */
	async #servedHosts(): Promise<string[]> {
		const [pangolin, core, settings] = await Promise.all([
			PangolinService.resourceHosts().catch(() => null),
			coreHosts(),
			InstanceSettingsDTO.get(),
		]);
		const row = settings.toJSON();
		const own = [row.pangolinApiBaseUrl, row.pangolinNewtEndpoint].flatMap(
			(url) => (url && URL.canParse(url) ? [new URL(url).hostname] : []),
		);
		return [...new Set([...(pangolin ?? []), ...core.keys(), ...own])].sort();
	}

	/** Writes the certificate routers of every hostname on its way, or removes the file when none is. */
	async #writeCertFile(): Promise<void> {
		const dir = config.traefik.dynamicConfigDir;
		if (!dir) {
			throw new Error(
				"Traefik's dynamic config directory isn't set (Settings → Networking).",
			);
		}
		const path = join(dir, EDGE_ROUTE_FILE);
		const hostnames = (await EdgeMoveDTO.list()).map((move) => move.hostname);
		const yaml = edgeCertConfig(hostnames, config.traefik.entrypoint);
		await (yaml ? writeFile(path, yaml) : rm(path, { force: true }));
	}
}

export const EdgeMoveService = new EdgeMoveServiceClass();
