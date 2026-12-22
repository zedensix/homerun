import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";

mock.module("$app/env", () => ({
	browser: false,
	building: false,
	dev: false,
}));

const { DomainDnsService, recordFor } =
	await import("../../../src/lib/services/domain/dns.service");
const { DomainDTO } = await import("../../../src/lib/dto/domain-dto");
const { DnsConnectionDTO } =
	await import("../../../src/lib/dto/dns/connection-dto");
const { DnsManagedRecordDTO } =
	await import("../../../src/lib/dto/dns/managed-record-dto");
const { EdgeMoveDTO } = await import("../../../src/lib/dto/edge-move-dto");

import type {
	DnsProviderClient,
	DnsRecord,
} from "../../../src/lib/services/dns-providers/types";

const restorers: { mockRestore: () => void }[] = [];

afterEach(() => {
	for (const spy of restorers.splice(0)) {
		spy.mockRestore();
	}
});

let next = 100;

/** An in-memory provider holding `records`. */
function fakeProvider(records: DnsRecord[]): DnsProviderClient {
	return {
		async createRecord(_zone, input) {
			const record = {
				content: input.content,
				id: `r${next++}`,
				name: input.name,
				priority: null,
				ttl: input.ttl ?? null,
				type: input.type,
			};
			records.push(record);
			return record;
		},
		async deleteRecord(_zone, record) {
			const index = records.findIndex(
				(candidate) => candidate.id === record.id,
			);
			if (index >= 0) {
				records.splice(index, 1);
			}
		},
		async listRecords() {
			return [...records];
		},
		async listZones() {
			return [{ id: "z1", name: "example.com" }];
		},
		async updateRecord(_zone, record, input) {
			const stored = records.find((candidate) => candidate.id === record.id);
			if (stored) {
				stored.content = input.content;
				stored.ttl = input.ttl ?? null;
			}
			return { ...record, content: input.content, ttl: input.ttl ?? null };
		},
	};
}

/** Wires one managed domain `example.com`, pointing at `target`, over `records`, with an in-memory tracking table. */
function setup(
	records: DnsRecord[],
	target: string | null = "203.0.113.10",
	autoRecords = true,
	followPublicIp = false,
) {
	const tracked = new Map<string, DnsRecord>();
	const direct = new Set<string>();
	const updates: unknown[] = [];
	const domain = {
		connectionId: "c1",
		id: "d1",
		name: "example.com",
		toJSON: () => ({
			autoRecords,
			connectionId: "c1",
			followPublicIp,
			id: "d1",
			name: "example.com",
			target,
			zoneId: "z1",
			zoneName: "example.com",
		}),
		update: async (input: unknown) => {
			updates.push(input);
		},
		zone: () => ({ id: "z1", name: "example.com" }),
	} as never;
	restorers.push(
		spyOn(EdgeMoveDTO, "isDirect").mockImplementation(async (host: string) =>
			direct.has(host),
		),
		spyOn(DomainDTO, "list").mockResolvedValue([domain]),
		spyOn(DomainDTO, "forHostname").mockImplementation(async (host: string) =>
			host === "example.com" || host.endsWith(".example.com") ? domain : null,
		),
		spyOn(DnsConnectionDTO, "get").mockResolvedValue({
			client: () => fakeProvider(records),
			name: "Cloudflare",
			toJSON: () => ({ provider: "cloudflare" }),
		} as never),
		spyOn(DnsManagedRecordDTO, "find").mockImplementation(
			async (_domainId: string, name: string) => {
				const record = tracked.get(name);
				return record
					? ({
							asRecord: () => record,
							untrack: async () => tracked.delete(name),
						} as never)
					: null;
			},
		),
		spyOn(DnsManagedRecordDTO, "track").mockImplementation(
			async (_domainId: string, record: DnsRecord) => {
				tracked.set(record.name, record);
			},
		),
		spyOn(DnsManagedRecordDTO, "listForDomain").mockImplementation(async () =>
			[...tracked.values()].map(
				(record) => ({ asRecord: () => record }) as never,
			),
		),
	);
	return { direct, domain, tracked, updates };
}

describe("recordFor", () => {
	test("an IP gives an A or AAAA record, a hostname a CNAME, never on the apex or itself", () => {
		expect(recordFor("App.example.com", "203.0.113.10", "example.com")).toEqual(
			{ content: "203.0.113.10", name: "app.example.com", type: "A" },
		);
		expect(
			recordFor("app.example.com", "2001:db8::1", "example.com")?.type,
		).toBe("AAAA");
		expect(
			recordFor("app.example.com", "Host.Example.net.", "example.com"),
		).toEqual({
			content: "host.example.net",
			name: "app.example.com",
			type: "CNAME",
		});
		expect(
			recordFor("example.com", "host.example.net", "example.com"),
		).toBeNull();
		expect(
			recordFor("host.example.net", "host.example.net", "example.net"),
		).toBeNull();
	});
});

describe("DomainDnsService.syncHostname", () => {
	test("creates a record for a new hostname and tracks it, then leaves it as is", async () => {
		const records: DnsRecord[] = [];
		const { tracked } = setup(records);
		expect(
			await DomainDnsService.syncHostname("app.example.com"),
		).toMatchObject({
			detail: "created A → 203.0.113.10",
			ok: true,
			provider: "Cloudflare",
		});
		expect(tracked.has("app.example.com")).toBe(true);
		expect(
			await DomainDnsService.syncHostname("app.example.com"),
		).toMatchObject({ detail: "A 203.0.113.10 (unchanged)" });
		expect(records).toHaveLength(1);
	});

	test("fixes the record it created when the target changes", async () => {
		const records: DnsRecord[] = [];
		setup(records);
		await DomainDnsService.syncHostname("app.example.com");
		restorers.splice(0).forEach((spy) => spy.mockRestore());
		setup(records, "198.51.100.7");
		const tracked = records[0] as DnsRecord;
		spyOn(DnsManagedRecordDTO, "find").mockResolvedValue({
			asRecord: () => tracked,
		} as never);
		expect(
			await DomainDnsService.syncHostname("app.example.com"),
		).toMatchObject({ detail: "updated A → 198.51.100.7" });
		expect(records[0]?.content).toBe("198.51.100.7");
	});

	test("never touches a record someone made by hand", async () => {
		const records: DnsRecord[] = [
			{
				content: "192.0.2.1",
				id: "hand",
				name: "app.example.com",
				priority: null,
				ttl: null,
				type: "A",
			},
		];
		setup(records);
		expect(
			await DomainDnsService.syncHostname("app.example.com"),
		).toMatchObject({ ok: false });
		expect(records).toEqual([
			{
				content: "192.0.2.1",
				id: "hand",
				name: "app.example.com",
				priority: null,
				ttl: null,
				type: "A",
			},
		]);
	});

	test("does nothing for a hostname outside every domain or with automation off", async () => {
		setup([], "203.0.113.10", false);
		expect(await DomainDnsService.syncHostname("app.example.com")).toBeNull();
		expect(await DomainDnsService.syncHostname("app.other.org")).toBeNull();
	});
});

describe("DomainDnsService.deleteHostname and pointAtServer", () => {
	test("deletes only the records it created", async () => {
		const records: DnsRecord[] = [];
		setup(records);
		await DomainDnsService.syncHostname("app.example.com");
		records.push({
			content: "192.0.2.1",
			id: "hand",
			name: "mail.example.com",
			priority: null,
			ttl: null,
			type: "A",
		});
		expect(
			await DomainDnsService.deleteHostname("app.example.com"),
		).toMatchObject({ detail: "deleted", ok: true });
		expect(
			await DomainDnsService.deleteHostname("mail.example.com"),
		).toBeNull();
		expect(records.map((record) => record.id)).toEqual(["hand"]);
	});

	test("points the apex and a wildcard at an IP, skipping what's already there", async () => {
		const records: DnsRecord[] = [];
		const { domain } = setup(records);
		expect(await DomainDnsService.pointAtServer(domain)).toEqual([
			"example.com: created A → 203.0.113.10",
			"*.example.com: created A → 203.0.113.10",
		]);
		expect(await DomainDnsService.pointAtServer(domain)).toEqual([
			"example.com: already A 203.0.113.10",
			"*.example.com: already A 203.0.113.10",
		]);
	});

	test("takes over the address records already on the apex and wildcard", async () => {
		const records: DnsRecord[] = [
			{
				content: "198.51.100.9",
				id: "apex",
				name: "example.com",
				priority: null,
				ttl: 3600,
				type: "A",
			},
			{
				content: "2001:db8::9",
				id: "apex6",
				name: "example.com",
				priority: null,
				ttl: 3600,
				type: "AAAA",
			},
			{
				content: "old.example.net",
				id: "star",
				name: "*.example.com",
				priority: null,
				ttl: 3600,
				type: "CNAME",
			},
		];
		const { domain, tracked } = setup(records);
		expect(await DomainDnsService.pointAtServer(domain)).toEqual([
			"example.com: A 198.51.100.9 → 203.0.113.10, removed AAAA 2001:db8::9",
			"*.example.com: created A → 203.0.113.10, removed CNAME old.example.net",
		]);
		expect(
			records.map((record) => [record.name, record.type, record.content]),
		).toEqual([
			["example.com", "A", "203.0.113.10"],
			["*.example.com", "A", "203.0.113.10"],
		]);
		expect([...tracked.keys()].sort()).toEqual([
			"*.example.com",
			"example.com",
		]);
	});

	test("a hostname target can't go on the apex", async () => {
		const { domain } = setup([], "server.example.net");
		expect(await DomainDnsService.pointAtServer(domain)).toEqual([
			"example.com: needs an IP target (a CNAME can't sit on the apex)",
			"*.example.com: created CNAME → server.example.net",
		]);
	});
});

describe("DomainDnsService manual record edits", () => {
	const hand = (): DnsRecord => ({
		content: "192.0.2.1",
		id: "hand",
		name: "mail.example.com",
		priority: null,
		ttl: null,
		type: "A",
	});

	test("lists the domain's records with which ones Homerun made, sorted", async () => {
		const records: DnsRecord[] = [
			hand(),
			{ ...hand(), id: "other", name: "x.other.org" },
		];
		const { domain } = setup(records);
		await DomainDnsService.syncHostname("app.example.com");
		expect(
			(await DomainDnsService.records(domain)).map((r) => [r.name, r.managed]),
		).toEqual([
			["app.example.com", true],
			["mail.example.com", false],
		]);
	});

	test("creates, updates and deletes by hand, keeping tracking in step", async () => {
		const records: DnsRecord[] = [];
		const { domain, tracked } = setup(records);
		await DomainDnsService.syncHostname("app.example.com");
		const created = await DomainDnsService.createRecord(domain, {
			content: "hello",
			name: "txt.example.com",
			type: "TXT",
		});
		expect(tracked.has("txt.example.com")).toBe(false);
		await expect(
			DomainDnsService.createRecord(domain, {
				content: "x",
				name: "a.other.org",
				type: "TXT",
			}),
		).rejects.toThrow("isn't under example.com");

		const managedId = tracked.get("app.example.com")?.id as string;
		await DomainDnsService.updateRecord(domain, managedId, {
			content: "198.51.100.9",
			name: "app.example.com",
			type: "A",
		});
		expect(tracked.get("app.example.com")?.content).toBe("198.51.100.9");
		await DomainDnsService.updateRecord(domain, created.id, {
			content: "bye",
			name: "txt.example.com",
			type: "TXT",
		});
		await expect(
			DomainDnsService.updateRecord(domain, "gone", {
				content: "x",
				name: "app.example.com",
				type: "A",
			}),
		).rejects.toThrow("doesn't exist");

		await DomainDnsService.deleteRecord(domain, managedId);
		await DomainDnsService.deleteRecord(domain, created.id);
		await DomainDnsService.deleteRecord(domain, "gone");
		expect(records).toEqual([]);
		expect(tracked.size).toBe(0);
	});

	test("refuses to edit a domain with no linked zone", async () => {
		const { domain } = setup([], null);
		restorers.push(spyOn(DnsConnectionDTO, "get").mockResolvedValue(null));
		await expect(DomainDnsService.records(domain)).rejects.toThrow(
			"Link the domain",
		);
		await expect(DomainDnsService.pointAtServer(domain)).rejects.toThrow(
			"Link the domain",
		);
	});

	test("a domain with no target reports it, a hand record matching the target is fine", async () => {
		const { config } = await import("../../../src/lib/config");
		const base = config.baseDomain;
		config.baseDomain = "";
		try {
			setup([], null);
			expect(
				await DomainDnsService.syncHostname("app.example.com"),
			).toMatchObject({ ok: false });
		} finally {
			config.baseDomain = base;
		}
		restorers.splice(0).forEach((spy) => spy.mockRestore());
		setup([{ ...hand(), name: "app.example.com", content: "203.0.113.10" }]);
		expect(
			await DomainDnsService.syncHostname("app.example.com"),
		).toMatchObject({ ok: true, detail: expect.stringContaining("already") });
		restorers.splice(0).forEach((spy) => spy.mockRestore());
		setup([], "example.com");
		expect(await DomainDnsService.syncHostname("example.com")).toMatchObject({
			detail: expect.stringContaining("left alone"),
		});
	});
});

describe("DomainDnsService following the public IP", () => {
	/** Answers the public IP lookup with `answers`, one per call, the last one repeating. */
	function publicIpAnswers(...answers: (string | Error)[]) {
		const calls: string[] = [];
		restorers.push(
			spyOn(globalThis, "fetch").mockImplementation((async (url: string) => {
				calls.push(String(url));
				const answer = answers[Math.min(calls.length, answers.length) - 1];
				if (answer instanceof Error) {
					throw answer;
				}
				return new Response(answer);
			}) as never),
		);
		return calls;
	}

	test("new records point at the public IP, and every record moves when it changes", async () => {
		const records: DnsRecord[] = [];
		const { domain, tracked } = setup(records, "198.51.100.1", true, true);
		publicIpAnswers("203.0.113.7", "203.0.113.8");
		await DomainDnsService.publicIp(true);
		expect(
			await DomainDnsService.syncHostname("app.example.com"),
		).toMatchObject({ detail: "created A → 203.0.113.7", ok: true });
		await DomainDnsService.pointAtServer(domain);
		expect(records.map((record) => record.content)).toEqual([
			"203.0.113.7",
			"203.0.113.7",
			"203.0.113.7",
		]);

		await DomainDnsService.followPublicIp();
		expect(records.map((record) => record.content)).toEqual([
			"203.0.113.8",
			"203.0.113.8",
			"203.0.113.8",
		]);
		expect(
			[...tracked.values()].every((record) => record.content === "203.0.113.8"),
		).toBe(true);
	});

	test("replaces a CNAME it created with an A record, and leaves hand-made records alone", async () => {
		const records: DnsRecord[] = [
			{
				content: "home.example.net",
				id: "hand",
				name: "nas.example.com",
				priority: null,
				ttl: null,
				type: "CNAME",
			},
		];
		const { tracked } = setup(records, "home.example.net");
		await DomainDnsService.syncHostname("app.example.com");
		expect(tracked.get("app.example.com")?.type).toBe("CNAME");
		restorers.splice(0).forEach((spy) => spy.mockRestore());

		const again = setup(records, "home.example.net", true, true);
		for (const [name, record] of tracked) {
			again.tracked.set(name, record);
		}
		publicIpAnswers("203.0.113.7");
		await DomainDnsService.followPublicIp();
		expect(
			records.find((record) => record.name === "app.example.com"),
		).toMatchObject({ content: "203.0.113.7", type: "A" });
		expect(records.find((record) => record.id === "hand")).toMatchObject({
			content: "home.example.net",
			type: "CNAME",
		});
	});

	test("one click moves the apex, wildcard and service records with a one-minute TTL", async () => {
		const records: DnsRecord[] = [];
		const { tracked } = setup(records, "198.51.100.1");
		await DomainDnsService.syncHostname("app.example.com");
		expect(records[0]).toMatchObject({ content: "198.51.100.1", ttl: null });
		records.push({
			content: "198.51.100.1",
			id: "hand",
			name: "*.example.com",
			priority: null,
			ttl: 3600,
			type: "A",
		});
		restorers.splice(0).forEach((spy) => spy.mockRestore());

		const again = setup(records, "198.51.100.1", true, true);
		for (const [name, record] of tracked) {
			again.tracked.set(name, record);
		}
		publicIpAnswers("203.0.113.7");
		await DomainDnsService.publicIp(true);
		expect(await DomainDnsService.pointAtServer(again.domain)).toEqual([
			"example.com: created A → 203.0.113.7",
			"*.example.com: A 198.51.100.1 → 203.0.113.7",
			"1 service records moved to 203.0.113.7",
		]);
		expect(
			records.map((record) => [record.name, record.content, record.ttl]),
		).toEqual([
			["app.example.com", "203.0.113.7", 60],
			["*.example.com", "203.0.113.7", 60],
			["example.com", "203.0.113.7", 60],
		]);
	});

	test("the five-minute pass leaves a record whose only difference is its TTL", async () => {
		const records: DnsRecord[] = [
			{
				content: "203.0.113.7",
				id: "app",
				name: "app.example.com",
				priority: null,
				ttl: 300,
				type: "A",
			},
		];
		const { tracked } = setup(records, "198.51.100.1", true, true);
		tracked.set("app.example.com", records[0] as DnsRecord);
		publicIpAnswers("203.0.113.7");
		await DomainDnsService.followPublicIp();
		expect(records[0]?.ttl).toBe(300);
	});

	test("keeps the last address when the lookup fails, and calls nothing when no domain follows it", async () => {
		setup([], "198.51.100.1", true, true);
		publicIpAnswers("203.0.113.9", new Error("offline"), "not an ip");
		expect(await DomainDnsService.publicIp(true)).toBe("203.0.113.9");
		expect(await DomainDnsService.publicIp(true)).toBe("203.0.113.9");
		expect(await DomainDnsService.publicIp(true)).toBe("203.0.113.9");
		restorers.splice(0).forEach((spy) => spy.mockRestore());

		setup([], "198.51.100.1");
		const calls = publicIpAnswers("203.0.113.10");
		await DomainDnsService.followPublicIp();
		expect(calls).toEqual([]);
	});

	test("remapping drops the wildcard after giving every served and mail host its own record", async () => {
		const records: DnsRecord[] = [
			{
				content: "198.51.100.1",
				id: "w",
				name: "*.example.com",
				priority: null,
				ttl: 60,
				type: "A",
			},
			{
				content: "mail.example.com",
				id: "mx",
				name: "example.com",
				priority: 10,
				ttl: 3600,
				type: "MX",
			},
			{
				content: "198.51.100.1",
				id: "hand",
				name: "kept.example.com",
				priority: null,
				ttl: 3600,
				type: "A",
			},
		];
		const { domain, tracked, updates } = setup(records, "198.51.100.1", false);
		expect(
			await DomainDnsService.remapWithoutWildcard(domain, [
				"App.example.com",
				"kept.example.com",
				"elsewhere.net",
			]),
		).toEqual([
			"app.example.com: created A → 198.51.100.1",
			"mail.example.com: created A → 198.51.100.1",
			"*.example.com: removed A 198.51.100.1",
			"service records turned on",
		]);
		expect(records.map((record) => record.name).sort()).toEqual([
			"app.example.com",
			"example.com",
			"kept.example.com",
			"mail.example.com",
		]);
		expect([...tracked.keys()].sort()).toEqual([
			"app.example.com",
			"mail.example.com",
		]);
		expect(updates).toEqual([{ autoRecords: true }]);
	});

	test("a moved hostname points at the public IP, stays there on sync, and goes back to the target", async () => {
		const records: DnsRecord[] = [
			{
				content: "198.51.100.1",
				id: "a",
				name: "app.example.com",
				priority: null,
				ttl: 3600,
				type: "A",
			},
		];
		const { direct } = setup(records, "198.51.100.1");
		publicIpAnswers("203.0.113.7");
		await DomainDnsService.publicIp(true);

		expect(await DomainDnsService.pointHost("app.example.com", true)).toBe(
			"A 198.51.100.1 → 203.0.113.7",
		);
		expect(records[0]).toMatchObject({ content: "203.0.113.7", ttl: 60 });

		direct.add("app.example.com");
		expect(
			await DomainDnsService.syncHostname("app.example.com"),
		).toMatchObject({ ok: true });
		expect(records).toHaveLength(1);
		expect(records[0]?.content).toBe("203.0.113.7");

		direct.clear();
		await DomainDnsService.pointHost("app.example.com", false);
		expect(records[0]).toMatchObject({ content: "198.51.100.1", ttl: 60 });
		await expect(
			DomainDnsService.pointHost("app.elsewhere.net", true),
		).rejects.toThrow("isn't under a domain");
	});
});
