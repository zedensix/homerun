import { describe, expect, mock, test } from "bun:test";

mock.module("$app/env", () => ({
	browser: false,
	building: false,
	dev: false,
}));

const { edgeCertConfig } =
	await import("../../../src/lib/services/edge-move.service");
const { hasWildcard, remapHosts } =
	await import("../../../src/lib/services/domain/remap");

import type { DnsRecord } from "../../../src/lib/services/dns-providers/types";

/** A record on `name` with the given type and content. */
function record(name: string, type: string, content: string): DnsRecord {
	return { content, id: name + type, name, priority: null, ttl: null, type };
}

describe("edgeCertConfig", () => {
	test("asks a DNS-challenge certificate per hostname through a router no request matches", () => {
		const parsed = JSON.parse(
			edgeCertConfig(["app.example.com"], "websecure") ?? "",
		);
		expect(parsed.http.routers["homerun-edge-app-example-com"]).toEqual({
			entryPoints: ["websecure"],
			priority: 1,
			rule: "Host(`app.example.com`) && Header(`X-Homerun-Edge`, `certificate`)",
			service: "noop@internal",
			tls: {
				certResolver: "letsencrypt-dns",
				domains: [{ main: "app.example.com" }],
			},
		});
		expect(edgeCertConfig([], "websecure")).toBeNull();
	});
});

describe("remapHosts and hasWildcard", () => {
	test("keeps the domain's names plus the hosts its MX and CNAME records name", () => {
		const records = [
			record("example.com", "MX", "mail.example.com."),
			record("www.example.com", "CNAME", "Front.example.com"),
			record("alias.example.com", "CNAME", "elsewhere.net"),
		];
		expect(
			remapHosts(
				"example.com",
				["App.example.com", "*.example.com", "other.net", "example.com"],
				records,
			),
		).toEqual(["app.example.com", "front.example.com", "mail.example.com"]);
	});

	test("only an address record on the wildcard counts", () => {
		expect(
			hasWildcard("example.com", [record("*.example.com", "TXT", "x")]),
		).toBe(false);
		expect(
			hasWildcard("Example.com", [record("*.example.com.", "A", "192.0.2.1")]),
		).toBe(true);
	});
});
