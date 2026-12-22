import { config } from "#lib/config.js";
import { DnsConnectionDTO } from "#lib/dto/dns/connection-dto.js";
import { DnsManagedRecordDTO } from "#lib/dto/dns/managed-record-dto.js";
import { DomainDTO } from "#lib/dto/domain-dto.js";
import { EdgeMoveDTO } from "#lib/dto/edge-move-dto.js";
import { Logger } from "#lib/logger.js";

import { bareTarget, inZone, normalizeName } from "../dns-providers/http.ts";
import { dnsProviderById } from "../dns-providers/index.ts";
import type {
	DnsProviderClient,
	DnsRecord,
	DnsRecordInput,
	DnsZone,
} from "../dns-providers/types.ts";
import type { DnsSyncResult } from "../dns/result.ts";
import { remapHosts } from "./remap.ts";

const logger = new Logger("DNS");

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

const ADDRESS_TYPES = new Set(["A", "AAAA", "CNAME"]);

const PUBLIC_IP_URL = "https://api.ipify.org";

const PUBLIC_IP_TTL_MS = 5 * 60_000;

const FOLLOW_TTL = 60;

/**
 * The record a hostname needs to reach `target`: an A record for an IPv4
 * address, AAAA for an IPv6 one, a CNAME for a hostname. Null when the
 * target is the hostname itself, or a CNAME would sit on the zone apex,
 * which DNS doesn't allow.
 */
export function recordFor(
	hostname: string,
	target: string,
	zoneApex: string,
): DnsRecordInput | null {
	const name = normalizeName(hostname);
	const value = target.trim();
	if (IPV4.test(value)) {
		return { content: value, name, type: "A" };
	}
	if (value.includes(":")) {
		return { content: value, name, type: "AAAA" };
	}
	const host = normalizeName(value);
	if (host === name || name === normalizeName(zoneApex)) {
		return null;
	}
	return { content: host, name, type: "CNAME" };
}

/** Whether a provider's record already holds what `input` asks for, its TTL included when `input` sets one. */
function sameRecord(record: DnsRecord, input: DnsRecordInput): boolean {
	return (
		record.type === input.type &&
		bareTarget(normalizeName(record.content)) ===
			bareTarget(normalizeName(input.content)) &&
		(input.ttl == null || record.ttl === input.ttl)
	);
}

/** The TTL of the records Homerun writes under a domain: a minute (or the provider's floor) when it follows the public IP or `short` asks for it, so a new address reaches resolvers fast, else the provider's default. */
function ttlFor(
	{ connection, domain }: Managed,
	short = domain.toJSON().followPublicIp,
): number | null {
	if (!short) {
		return null;
	}
	const floor = dnsProviderById(connection.toJSON().provider)?.minTtl ?? 0;
	return Math.max(FOLLOW_TTL, floor);
}

/** `input` with the TTL Homerun gives records under the managed domain. */
function withTtl(
	managed: Managed,
	input: DnsRecordInput | null,
): DnsRecordInput | null {
	return input && { ...input, ttl: ttlFor(managed) };
}

interface Managed {
	client: DnsProviderClient;
	connection: DnsConnectionDTO;
	domain: DomainDTO;
	zone: DnsZone;
}

/**
 * Keeps the DNS records of services' hostnames in step with the domains the
 * instance manages: a hostname under a domain linked to a DNS connection's
 * zone gets the record pointing at the domain's target (the base domain
 * unless set) created, fixed and removed as services come and go. It only
 * ever touches records it created (`DnsManagedRecordDTO`); a record someone
 * made by hand on the same name is reported and left alone.
 */
class DomainDnsServiceClass {
	#publicIp: { at: number; value: string } | null = null;

	/**
	 * This server's public IPv4 as the internet sees it, looked up again once
	 * the last answer is five minutes old (or always, with `fresh`).
	 *
	 * @returns The address, the last one known when the lookup fails, null
	 *   when none ever succeeded.
	 */
	async publicIp(fresh = false): Promise<string | null> {
		if (
			!fresh &&
			this.#publicIp &&
			Date.now() - this.#publicIp.at < PUBLIC_IP_TTL_MS
		) {
			return this.#publicIp.value;
		}
		try {
			const response = await fetch(PUBLIC_IP_URL, {
				signal: AbortSignal.timeout(10_000),
			});
			const value = (await response.text()).trim();
			if (!response.ok || !IPV4.test(value)) {
				throw new Error(`answered ${response.status} ${value.slice(0, 64)}`);
			}
			if (this.#publicIp && this.#publicIp.value !== value) {
				logger.info(`Public IP changed: ${this.#publicIp.value} → ${value}`);
			}
			this.#publicIp = { at: Date.now(), value };
		} catch (error) {
			logger.warn(
				`Couldn't look up the public IP at ${PUBLIC_IP_URL}, keeping ${this.#publicIp?.value ?? "none"}`,
				error,
			);
		}
		return this.#publicIp?.value ?? null;
	}

	/** The domain, connection, client and zone that manage `hostname`, null when none does or automation is off there. */
	async #managing(hostname: string, automatic = true): Promise<Managed | null> {
		const domain = await DomainDTO.forHostname(hostname);
		const row = domain?.toJSON();
		if (!domain || !row?.connectionId || (automatic && !row.autoRecords)) {
			return null;
		}
		const zone = domain.zone();
		const connection = await DnsConnectionDTO.get(row.connectionId);
		if (!zone || !connection) {
			return null;
		}
		return { client: connection.client(), connection, domain, zone };
	}

	/** Where a domain's service records point: the public IP when it follows it, its own target, else the base domain. */
	async targetOf(domain: DomainDTO): Promise<string | null> {
		const row = domain.toJSON();
		if (row.followPublicIp) {
			return await this.publicIp();
		}
		return row.target ?? config.baseDomain ?? null;
	}

	/**
	 * Moves every record Homerun created under the domains that follow the
	 * public IP onto the current one with a one-minute TTL: the service
	 * records and the apex and wildcard **Point at this server** made. Only
	 * records whose address or TTL is off reach the provider.
	 */
	async followPublicIp(): Promise<void> {
		const domains = (await DomainDTO.list()).filter(
			(domain) => domain.toJSON().followPublicIp && domain.connectionId,
		);
		if (domains.length === 0) {
			return;
		}
		const ip = await this.publicIp(true);
		if (!ip) {
			return;
		}
		for (const domain of domains) {
			// oxlint-disable-next-line no-await-in-loop -- one domain at a time, few of them
			await this.#repoint(domain, ip).catch((error: unknown) => {
				logger.warn(`Couldn't move ${domain.name}'s records to ${ip}`, error);
			});
		}
	}

	/**
	 * Points the domain's stale managed records at `ip`, replacing any that
	 * aren't an A record. A record whose only fault is its TTL is fixed only
	 * with `fixTtl`, so a provider that rounds TTLs isn't written to forever.
	 *
	 * @returns The names it moved.
	 */
	async #repoint(
		domain: DomainDTO,
		ip: string,
		fixTtl = false,
	): Promise<string[]> {
		const tracked = (await DnsManagedRecordDTO.listForDomain(domain.id)).map(
			(record) => record.asRecord(),
		);
		if (tracked.length === 0) {
			return [];
		}
		const managed = await this.#editable(domain);
		const { client, zone } = managed;
		const listed = await client.listRecords(zone);
		const ttl = ttlFor(managed);
		const wanted = (name: string): DnsRecordInput => ({
			content: ip,
			name,
			ttl,
			type: "A",
		});
		const stale = tracked.filter((record) => {
			const current = listed.find((candidate) => candidate.id === record.id);
			return (
				!current ||
				!sameRecord(current, {
					...wanted(record.name),
					ttl: fixTtl ? ttl : null,
				})
			);
		});
		for (const record of stale) {
			const current = listed.find((candidate) => candidate.id === record.id);
			if (current?.type === "A") {
				// oxlint-disable-next-line no-await-in-loop -- one record at a time, providers rate-limit
				const updated = await client.updateRecord(
					zone,
					current,
					wanted(record.name),
				);
				// oxlint-disable-next-line no-await-in-loop -- see above
				await DnsManagedRecordDTO.track(domain.id, updated);
				continue;
			}
			if (current) {
				// oxlint-disable-next-line no-await-in-loop -- see above
				await client.deleteRecord(zone, current);
			}
			// oxlint-disable-next-line no-await-in-loop -- see above
			const created = await client.createRecord(zone, wanted(record.name));
			// oxlint-disable-next-line no-await-in-loop -- see above
			await DnsManagedRecordDTO.track(domain.id, created);
		}
		const names = stale.map((record) => record.name);
		if (names.length > 0) {
			logger.info(
				`Domain moved to the public IP: ${domain.name} → ${ip} (${names.join(", ")})`,
			);
		}
		return names;
	}

	/**
	 * Creates or corrects the record for one service hostname.
	 *
	 * @returns What happened, or null when no managed domain covers the hostname.
	 */
	async syncHostname(hostname: string): Promise<DnsSyncResult | null> {
		if (await EdgeMoveDTO.isDirect(hostname)) {
			const linked = await this.#managing(hostname, false);
			return linked
				? {
						detail: await this.pointHost(hostname, true),
						ok: true,
						provider: linked.connection.name,
					}
				: null;
		}
		const managed = await this.#managing(hostname);
		if (!managed) {
			return null;
		}
		const { client, connection, domain, zone } = managed;
		const provider = connection.name;
		const target = await this.targetOf(domain);
		if (!target) {
			return {
				detail: "set where the domain's records point first",
				ok: false,
				provider,
			};
		}
		const wanted = withTtl(managed, recordFor(hostname, target, zone.name));
		if (!wanted) {
			return {
				detail: `left alone (it's the target, or the zone apex with a hostname target)`,
				ok: true,
				provider,
			};
		}
		const name = normalizeName(hostname);
		const existing = (await client.listRecords(zone)).filter(
			(record) =>
				normalizeName(record.name) === name && ADDRESS_TYPES.has(record.type),
		);
		const tracked = await DnsManagedRecordDTO.find(domain.id, name);
		const current = tracked
			? existing.find((record) => record.id === tracked.asRecord().id)
			: undefined;
		if (current && sameRecord(current, wanted)) {
			return {
				detail: `${wanted.type} ${wanted.content} (unchanged)`,
				ok: true,
				provider,
			};
		}
		if (current && current.type === wanted.type) {
			const updated = await client.updateRecord(zone, current, wanted);
			await DnsManagedRecordDTO.track(domain.id, updated);
			return {
				detail: `updated ${wanted.type} → ${wanted.content}`,
				ok: true,
				provider,
			};
		}
		if (current) {
			await client.deleteRecord(zone, current);
		}
		const foreign = existing.find((record) => record.id !== current?.id);
		if (foreign) {
			return sameRecord(foreign, { ...wanted, ttl: null })
				? {
						detail: `already ${foreign.type} ${foreign.content} (a record you manage)`,
						ok: true,
						provider,
					}
				: {
						detail: `has a ${foreign.type} record Homerun didn't create (${foreign.content}), left alone`,
						ok: false,
						provider,
					};
		}
		const created = await client.createRecord(zone, wanted);
		await DnsManagedRecordDTO.track(domain.id, created);
		return {
			detail: `created ${wanted.type} → ${wanted.content}`,
			ok: true,
			provider,
		};
	}

	/**
	 * Deletes the record Homerun created for a hostname that's gone.
	 *
	 * @returns What happened, or null when it manages no record for it.
	 */
	async deleteHostname(hostname: string): Promise<DnsSyncResult | null> {
		const managed = await this.#managing(hostname, false);
		const tracked = managed
			? await DnsManagedRecordDTO.find(managed.domain.id, hostname)
			: null;
		if (!managed || !tracked) {
			return null;
		}
		await managed.client.deleteRecord(managed.zone, tracked.asRecord());
		await tracked.untrack();
		return { detail: "deleted", ok: true, provider: managed.connection.name };
	}

	/** A domain's client and zone for editing its records by hand, however its automation is set. */
	async #editable(domain: DomainDTO): Promise<Managed> {
		const row = domain.toJSON();
		const zone = domain.zone();
		const connection = row.connectionId
			? await DnsConnectionDTO.get(row.connectionId)
			: null;
		if (!zone || !connection) {
			throw new Error("Link the domain to a DNS provider zone first.");
		}
		return { client: connection.client(), connection, domain, zone };
	}

	/**
	 * Every record in a domain's zone that belongs to the domain (the zone can
	 * hold other domains), with whether Homerun created it.
	 *
	 * @throws When the domain isn't linked to a zone, or the provider refuses.
	 */
	async records(
		domain: DomainDTO,
	): Promise<(DnsRecord & { managed: boolean })[]> {
		const { client, zone } = await this.#editable(domain);
		const managed = new Set(
			(await DnsManagedRecordDTO.listForDomain(domain.id)).map(
				(record) => record.asRecord().id,
			),
		);
		return (await client.listRecords(zone))
			.filter((record) => inZone(record.name, domain.name))
			.map((record) => ({ ...record, managed: managed.has(record.id) }))
			.sort(
				(a, b) => a.name.localeCompare(b.name) || a.type.localeCompare(b.type),
			);
	}

	/**
	 * Adds a record by hand. It's the admin's, so Homerun doesn't track it.
	 *
	 * @throws When the name isn't under the domain, or the provider refuses.
	 */
	async createRecord(
		domain: DomainDTO,
		input: DnsRecordInput,
	): Promise<DnsRecord> {
		const { client, zone } = await this.#editable(domain);
		if (!inZone(input.name, domain.name)) {
			throw new Error(`${input.name} isn't under ${domain.name}.`);
		}
		return await client.createRecord(zone, input);
	}

	/**
	 * Replaces one record's value by hand; a record Homerun created stays
	 * tracked with the new value.
	 *
	 * @returns The record as the provider holds it now, its id changed on
	 *   providers that derive it from the value.
	 * @throws When the record is gone, or the provider refuses.
	 */
	async updateRecord(
		domain: DomainDTO,
		recordId: string,
		input: DnsRecordInput,
	): Promise<DnsRecord> {
		const { client, zone } = await this.#editable(domain);
		const record = (await client.listRecords(zone)).find(
			(candidate) => candidate.id === recordId,
		);
		if (!record) {
			throw new Error("That record doesn't exist any more.");
		}
		const updated = await client.updateRecord(zone, record, input);
		const tracked = await DnsManagedRecordDTO.find(domain.id, record.name);
		if (tracked?.asRecord().id === recordId) {
			await DnsManagedRecordDTO.track(domain.id, updated);
		}
		return updated;
	}

	/**
	 * Deletes one record by hand, and stops tracking it when Homerun made it.
	 *
	 * @throws When the provider refuses.
	 */
	async deleteRecord(domain: DomainDTO, recordId: string): Promise<void> {
		const { client, zone } = await this.#editable(domain);
		const record = (await client.listRecords(zone)).find(
			(candidate) => candidate.id === recordId,
		);
		if (!record) {
			return;
		}
		await client.deleteRecord(zone, record);
		const tracked = await DnsManagedRecordDTO.find(domain.id, record.name);
		if (tracked?.asRecord().id === recordId) {
			await tracked.untrack();
		}
	}

	/**
	 * Points a domain itself at the server: its apex (only when the target
	 * is an IP, a CNAME can't sit there) and a wildcard, so every name under
	 * it reaches the server without a record each. Whatever address records
	 * already sit on those two names are replaced and kept in step from then
	 * on, hand-made ones included. When the domain follows the public IP, the
	 * service records move with them in the same pass.
	 *
	 * @returns One line per record.
	 * @throws When the domain isn't linked to a zone, or has no target.
	 */
	async pointAtServer(domain: DomainDTO): Promise<string[]> {
		const managed = await this.#managing(domain.name, false);
		const target = await this.targetOf(domain);
		if (!managed || !target) {
			throw new Error(
				"Link the domain to a DNS provider zone and set its target first.",
			);
		}
		const lines: string[] = [];
		for (const hostname of [domain.name, `*.${domain.name}`]) {
			const wanted = withTtl(
				managed,
				recordFor(
					hostname,
					target,
					hostname.startsWith("*.") ? "" : domain.name,
				),
			);
			if (!wanted) {
				lines.push(
					`${hostname}: needs an IP target (a CNAME can't sit on the apex)`,
				);
				continue;
			}
			// oxlint-disable-next-line no-await-in-loop -- two records, in order
			lines.push(`${hostname}: ${await this.#claim(managed, wanted)}`);
		}
		if (domain.toJSON().followPublicIp) {
			const moved = await this.#repoint(domain, target, true);
			if (moved.length > 0) {
				lines.push(`${moved.length} service records moved to ${target}`);
			}
		}
		logger.info(
			`Domain pointed at the server: ${domain.name} ${lines.join("; ")}`,
		);
		return lines;
	}

	/**
	 * Points one hostname at this server's public address (`direct`) or back
	 * at its domain's target, replacing the address records on that name and
	 * tracking the result, with a one-minute TTL either way so the next move
	 * is quick too. How a hostname moves off Pangolin, and back.
	 *
	 * @returns What changed, for the user.
	 * @throws When no domain linked to a zone covers it, or there's no address to point at.
	 */
	async pointHost(hostname: string, direct: boolean): Promise<string> {
		const managed = await this.#managing(hostname, false);
		if (!managed) {
			throw new Error(
				`${hostname} isn't under a domain linked to a DNS provider zone.`,
			);
		}
		const target = direct
			? await this.publicIp()
			: await this.targetOf(managed.domain);
		if (!target) {
			throw new Error(
				direct
					? "This server's public address isn't known yet."
					: "Set where the domain's records point first.",
			);
		}
		const wanted = recordFor(hostname, target, managed.zone.name);
		if (!wanted) {
			throw new Error(`${hostname} can't point at ${target}.`);
		}
		return await this.#claim(managed, {
			...wanted,
			ttl: ttlFor(managed, true),
		});
	}

	/**
	 * Gives each of `hostnames` under the domain its own address record at the
	 * domain's target where it has none, plus every in-domain host an MX or
	 * CNAME record names, then deletes the wildcard's address records, so
	 * each name can later move on its own. Turns the domain's service records
	 * on, so a new hostname still gets one once the wildcard is gone.
	 *
	 * @returns One line per change.
	 * @throws When the domain isn't linked to a zone, has no target, or the provider refuses.
	 */
	async remapWithoutWildcard(
		domain: DomainDTO,
		hostnames: string[],
	): Promise<string[]> {
		const managed = await this.#editable(domain);
		const target = await this.targetOf(domain);
		if (!target) {
			throw new Error("Set where the domain's records point first.");
		}
		const { client, zone } = managed;
		const listed = await client.listRecords(zone);
		const addresses = (name: string) =>
			listed.filter(
				(record) =>
					normalizeName(record.name) === normalizeName(name) &&
					ADDRESS_TYPES.has(record.type),
			);
		const lines: string[] = [];
		for (const hostname of remapHosts(domain.name, hostnames, listed)) {
			const wanted = recordFor(hostname, target, zone.name);
			if (addresses(hostname).length > 0 || !wanted) {
				continue;
			}
			// oxlint-disable-next-line no-await-in-loop -- one provider call at a time, some rate-limit hard
			const created = await client.createRecord(zone, {
				...wanted,
				ttl: ttlFor(managed, true),
			});
			// oxlint-disable-next-line no-await-in-loop -- see above
			await DnsManagedRecordDTO.track(domain.id, created);
			lines.push(`${hostname}: created ${wanted.type} → ${wanted.content}`);
		}
		for (const record of addresses(`*.${domain.name}`)) {
			// oxlint-disable-next-line no-await-in-loop -- see above
			await client.deleteRecord(zone, record);
			lines.push(`*.${domain.name}: removed ${record.type} ${record.content}`);
		}
		if (!domain.toJSON().autoRecords) {
			await domain.update({ autoRecords: true });
			lines.push("service records turned on");
		}
		logger.info(
			`Domain remapped without its wildcard: ${domain.name} ${lines.join("; ")}`,
		);
		return lines;
	}

	/**
	 * Makes `wanted` the only address record on its name and tracks it:
	 * one of the same type is updated in place, the others deleted.
	 *
	 * @returns What changed, for the user.
	 */
	async #claim(managed: Managed, wanted: DnsRecordInput): Promise<string> {
		const { client, domain, zone } = managed;
		const existing = (await client.listRecords(zone)).filter(
			(record) =>
				normalizeName(record.name) === normalizeName(wanted.name) &&
				ADDRESS_TYPES.has(record.type),
		);
		const reusable = existing.find((record) => record.type === wanted.type);
		const others = existing.filter((record) => record !== reusable);
		for (const record of others) {
			// oxlint-disable-next-line no-await-in-loop -- one provider call at a time, some rate-limit hard
			await client.deleteRecord(zone, record);
		}
		let record: DnsRecord;
		let line: string;
		if (reusable && sameRecord(reusable, wanted)) {
			record = reusable;
			line = `already ${wanted.type} ${wanted.content}`;
		} else if (reusable) {
			line = `${wanted.type} ${reusable.content} → ${wanted.content}`;
			record = await client.updateRecord(zone, reusable, wanted);
		} else {
			record = await client.createRecord(zone, wanted);
			line = `created ${wanted.type} → ${wanted.content}`;
		}
		await DnsManagedRecordDTO.track(domain.id, record);
		return others.length > 0
			? `${line}, removed ${others.map((other) => `${other.type} ${other.content}`).join(", ")}`
			: line;
	}
}

export const DomainDnsService = new DomainDnsServiceClass();
