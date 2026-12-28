import type { MailRecordCheck } from "#lib/services/mail.service.js";

import type { MailDnsRecord } from "./index.js";

/** What is wrong with one mail domain's DNS records, by their usual names. */
export interface MailDnsHealth {
	domain: string;
	id: string;
	missing: string[];
	wrong: string[];
}

/** The name a mail record goes by: MX, SPF, DKIM or DMARC, and `Address` for the server's own. */
export function mailRecordLabel(record: MailDnsRecord): string {
	if (record.type !== "TXT") {
		return record.type === "MX" ? "MX" : "Address";
	}
	if (record.name.startsWith("_dmarc.")) {
		return "DMARC";
	}
	return record.name.includes("._domainkey.") ? "DKIM" : "SPF";
}

/** Sums up a domain's record checks. */
export function mailDnsHealth(
	domain: { id: string; name: string },
	checks: MailRecordCheck[],
): MailDnsHealth {
	const labels = (state: MailRecordCheck["state"]) =>
		checks
			.filter((check) => check.state === state)
			.map((check) => mailRecordLabel(check.record));
	return {
		domain: domain.name,
		id: domain.id,
		missing: labels("missing"),
		wrong: labels("different"),
	};
}

/** A domain's DNS state in a few words, null when every record is in place. */
export function mailDnsProblem(health: MailDnsHealth): string | null {
	const total = health.missing.length + health.wrong.length;
	if (total === 0) {
		return null;
	}
	if (total === 1) {
		return health.missing[0]
			? `${health.missing[0]} missing`
			: `${health.wrong[0]} is wrong`;
	}
	return health.wrong.length === 0
		? `${total} records missing`
		: `${total} records to fix`;
}

/** The Mail page's one-sentence summary once every domain's records were checked. */
export function mailDnsHeadline(healths: MailDnsHealth[]): string {
	const broken = healths.filter((health) => mailDnsProblem(health));
	const [first] = broken;
	if (!first) {
		return healths.length === 1
			? `${healths[0]?.domain} can send and receive.`
			: "Every domain can send and receive.";
	}
	if (broken.length > 1) {
		return `${broken.length} domains cannot send yet, some DNS records are missing.`;
	}
	const total = first.missing.length + first.wrong.length;
	return total === 1
		? `${first.domain} cannot send yet, one DNS record is ${first.missing.length === 1 ? "missing" : "wrong"}.`
		: `${first.domain} cannot send yet, ${total} DNS records are ${first.wrong.length === 0 ? "missing" : "missing or wrong"}.`;
}
