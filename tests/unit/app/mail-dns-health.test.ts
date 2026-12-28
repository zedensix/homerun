import { describe, expect, test } from "bun:test";

import {
	mailDnsHeadline,
	mailDnsHealth,
	mailDnsProblem,
	mailRecordLabel,
} from "../../../src/lib/mail/dns-health";

function check(
	type: "A" | "MX" | "TXT",
	name: string,
	state: "different" | "missing" | "ok",
) {
	return {
		found: [],
		record: { content: "", name, priority: null, purpose: "", type },
		state,
	};
}

const ALL_SET = [
	check("A", "mail.example.com", "ok"),
	check("MX", "example.com", "ok"),
	check("TXT", "example.com", "ok"),
	check("TXT", "mail._domainkey.example.com", "ok"),
	check("TXT", "_dmarc.example.com", "ok"),
];
const DOMAIN = { id: "one", name: "example.com" };

describe("mail DNS health", () => {
	test("names each record", () => {
		expect(ALL_SET.map(({ record }) => mailRecordLabel(record))).toEqual([
			"Address",
			"MX",
			"SPF",
			"DKIM",
			"DMARC",
		]);
	});

	test("says nothing is wrong when every record is in place", () => {
		const health = mailDnsHealth(DOMAIN, ALL_SET);
		expect(mailDnsProblem(health)).toBeNull();
		expect(mailDnsHeadline([health])).toBe("example.com can send and receive.");
	});

	test("names the one record that is missing", () => {
		const health = mailDnsHealth(DOMAIN, [
			check("TXT", "mail._domainkey.example.com", "missing"),
		]);
		expect(mailDnsProblem(health)).toBe("DKIM missing");
		expect(mailDnsHeadline([health])).toBe(
			"example.com cannot send yet, one DNS record is missing.",
		);
	});

	test("counts several records and several domains", () => {
		const health = mailDnsHealth(DOMAIN, [
			check("MX", "example.com", "different"),
			check("TXT", "example.com", "missing"),
		]);
		expect(mailDnsProblem(health)).toBe("2 records to fix");
		expect(mailDnsHeadline([health, health])).toBe(
			"2 domains cannot send yet, some DNS records are missing.",
		);
	});
});
