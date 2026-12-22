import { normalizeName } from "../dns-providers/http.ts";
import type { DnsRecord } from "../dns-providers/types.ts";

/**
 * The names under `domainName` a remap without the wildcard gives a record of
 * their own: `hostnames` plus every in-domain host an MX or CNAME record of
 * the zone names (a mail host the wildcard used to cover), apex and wildcard
 * left out.
 */
export function remapHosts(
	domainName: string,
	hostnames: string[],
	listed: DnsRecord[],
): string[] {
	const suffix = `.${normalizeName(domainName)}`;
	const named = listed
		.filter((record) => record.type === "MX" || record.type === "CNAME")
		.map((record) => normalizeName(record.content));
	return [
		...new Set([...hostnames.map((name) => normalizeName(name)), ...named]),
	]
		.filter((name) => name.endsWith(suffix) && !name.startsWith("*."))
		.sort();
}

/** Whether `records` hold an address record on `domainName`'s wildcard. */
export function hasWildcard(domainName: string, records: DnsRecord[]): boolean {
	const wildcard = normalizeName(`*.${domainName}`);
	return records.some(
		(record) =>
			normalizeName(record.name) === wildcard &&
			["A", "AAAA", "CNAME"].includes(record.type),
	);
}
