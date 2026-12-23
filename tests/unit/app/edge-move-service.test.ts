import {
	afterEach,
	beforeEach,
	describe,
	expect,
	mock,
	spyOn,
	test,
} from "bun:test";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { restoreStubs, stub } from "../support/stub";

mock.module("$app/env", () => ({
	browser: false,
	building: false,
	dev: false,
}));

const { config } = await import("../../../src/lib/config");
const { Logger } = await import("../../../src/lib/logger");
const { DomainDTO } = await import("../../../src/lib/dto/domain-dto");
const { EdgeMoveDTO } = await import("../../../src/lib/dto/edge-move-dto");
const { InstanceSettingsDTO } =
	await import("../../../src/lib/dto/instance-settings/dto");
const owners = await import("../../../src/lib/server/hostname-owner");
const { DomainDnsService } =
	await import("../../../src/lib/services/domain/dns.service");
const { PangolinService } =
	await import("../../../src/lib/services/pangolin.service");
const edge = await import("../../../src/lib/services/edge-move.service");
const { EDGE_ROUTE_FILE, EdgeMoveService, probeThrough } = edge;

import type { DnsRecord } from "../../../src/lib/services/dns-providers/types";

interface Move {
	error: string | null;
	hostname: string;
	phase: "direct" | "preparing";
	startedAt: Date;
}

function domain(name: string, linked = true) {
	return {
		id: `d-${name}`,
		name,
		toJSON: () => ({ connectionId: linked ? "conn" : null }),
		zone: () => (linked ? { id: "zone" } : null),
	};
}

function move(hostname: string, overrides: Partial<Move> = {}): Move {
	return {
		error: null,
		hostname,
		phase: "preparing",
		startedAt: new Date(),
		...overrides,
	};
}

function record(name: string, type: string, content: string): DnsRecord {
	return { content, id: name + type, name, priority: null, ttl: null, type };
}

const originalTraefik = { ...config.traefik };
let directory = "";
let moves: Move[] = [];
let ownersByHost: Record<string, string> = {};
let pointed: { direct: boolean; hostname: string }[] = [];
let pointError: string | null = null;
let probes: Record<string, string | null> = {};
let ip: string | null = "203.0.113.7";
let logs: { level: string; message: string }[] = [];
const spies: { mockRestore: () => void }[] = [];

beforeEach(async () => {
	directory = await mkdtemp(join(tmpdir(), "homerun-edge-"));
	config.traefik.dynamicConfigDir = directory;
	config.traefik.entrypoint = "websecure";
	config.traefik.dnsChallengeDomains = ["example.com"];
	moves = [];
	ownersByHost = {};
	pointed = [];
	pointError = null;
	probes = {};
	ip = "203.0.113.7";
	logs = [];
	stub(EdgeMoveDTO, "list", async () => moves);
	stub(EdgeMoveDTO, "start", async (hostnames: string[]) => {
		for (const hostname of hostnames) {
			if (!moves.some((row) => row.hostname === hostname)) {
				moves.push(move(hostname));
			}
		}
	});
	stub(EdgeMoveDTO, "remove", async (hostnames: string[]) => {
		moves = moves.filter((row) => !hostnames.includes(row.hostname));
	});
	stub(
		EdgeMoveDTO,
		"update",
		async (hostname: string, phase: Move["phase"], error: string | null) => {
			const row = moves.find((candidate) => candidate.hostname === hostname);
			if (row) {
				Object.assign(row, { error, phase });
			}
		},
	);
	stub(PangolinService, "resourceHosts", async () => [
		"app.example.com",
		"Shop.example.com",
	]);
	stub(InstanceSettingsDTO, "get", async () => ({
		toJSON: () => ({
			pangolinApiBaseUrl: "https://api.pangolin.example.com/v1",
			pangolinNewtEndpoint: "not a url",
		}),
	}));
	stub(DomainDnsService, "publicIp", async () => ip);
	stub(
		DomainDnsService,
		"pointHost",
		async (hostname: string, direct: boolean) => {
			if (pointError) {
				throw new Error(pointError);
			}
			pointed.push({ direct, hostname });
			return direct ? "A → 203.0.113.7" : "CNAME → edge";
		},
	);
	spies.push(
		spyOn(owners, "coreHosts").mockImplementation(
			async () => new Map([["dash.example.com", "the Homerun dashboard"]]),
		),
		spyOn(owners, "hostnameOwner").mockImplementation(
			async (hostname: string) => ownersByHost[hostname] ?? null,
		),
		spyOn(edge, "probeThrough").mockImplementation(
			async (_ip: string, hostname: string) => probes[hostname] ?? null,
		),
	);
	for (const level of ["info", "warn"]) {
		stub(Logger.prototype, level, (message: string) => {
			logs.push({ level, message });
		});
	}
});

afterEach(async () => {
	restoreStubs();
	for (const spy of spies.splice(0)) {
		spy.mockRestore();
	}
	Object.assign(config.traefik, originalTraefik);
	await rm(directory, { force: true, recursive: true });
});

async function certFile(): Promise<Record<string, unknown> | null> {
	const path = join(directory, EDGE_ROUTE_FILE);
	if (!(await stat(path).catch(() => null))) {
		return null;
	}
	return JSON.parse(await readFile(path, "utf8")).http.routers;
}

describe("EdgeMoveService.domains", () => {
	test("lists the linked domains with their wildcard and the hosts a remap would keep", async () => {
		stub(DomainDTO, "list", async () => [
			domain("example.com"),
			domain("broken.net"),
			domain("manual.org", false),
		]);
		stub(DomainDnsService, "records", async (target: { name: string }) => {
			if (target.name === "broken.net") {
				throw new Error("provider down");
			}
			return [record("*.example.com", "A", "192.0.2.1")];
		});
		expect(await EdgeMoveService.domains()).toEqual([
			{
				hosts: [
					"api.pangolin.example.com",
					"app.example.com",
					"dash.example.com",
					"shop.example.com",
				],
				id: "d-example.com",
				name: "example.com",
				wildcard: true,
			},
			{ hosts: [], id: "d-broken.net", name: "broken.net", wildcard: false },
		]);
	});

	test("still lists Homerun's own hosts when Pangolin can't be reached", async () => {
		stub(PangolinService, "resourceHosts", async () => {
			throw new Error("offline");
		});
		stub(DomainDTO, "list", async () => [domain("example.com")]);
		stub(DomainDnsService, "records", async () => []);
		expect((await EdgeMoveService.domains())[0]?.hosts).toEqual([
			"api.pangolin.example.com",
			"dash.example.com",
		]);
	});
});

describe("EdgeMoveService.hosts", () => {
	test("merges the served hosts with the moves, with their domain, phase and owner", async () => {
		stub(DomainDTO, "list", async () => [domain("example.com")]);
		moves = [
			move("app.example.com", { error: "HTTP 502", phase: "preparing" }),
			move("old.other.net", { phase: "direct" }),
		];
		ownersByHost = { "app.example.com": "the service Web" };
		const hosts = await EdgeMoveService.hosts();
		expect(hosts.map((host) => host.hostname)).toEqual([
			"Shop.example.com",
			"api.pangolin.example.com",
			"app.example.com",
			"dash.example.com",
			"old.other.net",
		]);
		expect(hosts.find((host) => host.hostname === "app.example.com")).toEqual({
			domain: "example.com",
			error: "HTTP 502",
			hostname: "app.example.com",
			owner: "the service Web",
			phase: "preparing",
		});
		expect(hosts.find((host) => host.hostname === "old.other.net")).toEqual({
			domain: null,
			error: null,
			hostname: "old.other.net",
			owner: null,
			phase: "direct",
		});
		expect(
			hosts.find((host) => host.hostname === "dash.example.com")?.phase,
		).toBe("pangolin");
	});
});

describe("EdgeMoveService.remap", () => {
	test("remaps the domain with the served hosts, refuses an unknown one", async () => {
		const remapped: string[][] = [];
		stub(DomainDTO, "get", async (id: string) =>
			id === "d-example.com" ? domain("example.com") : null,
		);
		stub(
			DomainDnsService,
			"remapWithoutWildcard",
			async (_domain: unknown, hosts: string[]) => {
				remapped.push(hosts);
				return ["added app.example.com"];
			},
		);
		expect(await EdgeMoveService.remap("d-example.com")).toEqual([
			"added app.example.com",
		]);
		expect(remapped[0]).toContain("app.example.com");
		await expect(EdgeMoveService.remap("nope")).rejects.toThrow(
			"That domain doesn't exist.",
		);
	});
});

describe("EdgeMoveService.start", () => {
	test("starts the routed hostnames under a DNS-challenge domain and asks their certificate", async () => {
		ownersByHost = {
			"app.example.com": "the service Web",
			"site.other.net": "the redirect site.other.net",
		};
		const refused = await EdgeMoveService.start([
			" App.Example.com. ",
			"ghost.example.com",
			"site.other.net",
		]);
		expect(refused).toEqual([
			"ghost.example.com: nothing in Homerun routes it, create its service or redirect first",
			"site.other.net: its domain doesn't issue certificates through the DNS challenge",
		]);
		expect(moves.map((row) => row.hostname)).toEqual(["app.example.com"]);
		expect(Object.keys((await certFile()) ?? {})).toEqual([
			"homerun-edge-app-example-com",
		]);
		expect(logs.at(-1)?.message).toBe("Moving off Pangolin: app.example.com");
	});

	test("refuses to start without Traefik's dynamic config directory", async () => {
		config.traefik.dynamicConfigDir = "";
		await expect(EdgeMoveService.start([])).rejects.toThrow(
			"Traefik's dynamic config directory isn't set",
		);
		expect(logs).toEqual([]);
	});
});

describe("EdgeMoveService.back", () => {
	test("points each hostname back at its domain's target and drops its certificate", async () => {
		moves = [move("app.example.com"), move("shop.example.com")];
		await EdgeMoveService.start([]);
		expect(await certFile()).not.toBeNull();
		const lines = await EdgeMoveService.back([
			"app.example.com",
			"shop.example.com",
		]);
		expect(lines).toEqual([
			"app.example.com: CNAME → edge",
			"shop.example.com: CNAME → edge",
		]);
		expect(pointed.every((call) => !call.direct)).toBe(true);
		expect(await certFile()).toBeNull();
	});

	test("reports a provider failure in the hostname's line", async () => {
		moves = [move("app.example.com")];
		pointError = "zone locked";
		expect(await EdgeMoveService.back(["app.example.com"])).toEqual([
			"app.example.com: zone locked",
		]);
		expect(moves).toEqual([]);
	});
});

describe("EdgeMoveService.advance", () => {
	test("moves the record of each hostname that passes its check, keeps the others preparing", async () => {
		moves = [
			move("app.example.com"),
			move("slow.example.com"),
			move("done.example.com", { phase: "direct" }),
			move("stale.example.com", {
				startedAt: new Date(Date.now() - 16 * 60_000),
			}),
		];
		probes = { "slow.example.com": "answered HTTP 502 through 203.0.113.7" };
		await EdgeMoveService.advance();
		expect(pointed).toEqual([{ direct: true, hostname: "app.example.com" }]);
		expect(moves.map((row) => [row.hostname, row.phase, row.error])).toEqual([
			["app.example.com", "direct", null],
			[
				"slow.example.com",
				"preparing",
				"answered HTTP 502 through 203.0.113.7",
			],
			["done.example.com", "direct", null],
			["stale.example.com", "preparing", null],
		]);
		expect(logs.at(-1)?.message).toBe(
			"app.example.com: moved off Pangolin (A → 203.0.113.7)",
		);
	});

	test("keeps a hostname preparing with the provider's error when its record won't move", async () => {
		moves = [move("app.example.com")];
		pointError = "rate limited";
		await EdgeMoveService.advance();
		expect(moves[0]).toMatchObject({
			error: "rate limited",
			phase: "preparing",
		});
	});

	test("waits while nothing is preparing or the public address is unknown", async () => {
		await EdgeMoveService.advance();
		moves = [move("app.example.com")];
		ip = null;
		await EdgeMoveService.advance();
		expect(pointed).toEqual([]);
		expect(moves[0]?.phase).toBe("preparing");
	});
});

describe("EdgeMoveService.repointDirect", () => {
	test("points every moved hostname at the new address, logging a failure", async () => {
		moves = [
			move("app.example.com", { phase: "direct" }),
			move("wip.example.com"),
		];
		await EdgeMoveService.repointDirect();
		expect(pointed).toEqual([{ direct: true, hostname: "app.example.com" }]);
		pointError = "offline";
		await EdgeMoveService.repointDirect();
		expect(logs).toContainEqual({
			level: "warn",
			message: "Couldn't move app.example.com to the new address",
		});
	});
});

describe("probeThrough", () => {
	test("reports why the address can't be reached", async () => {
		for (const spy of spies.splice(0)) {
			spy.mockRestore();
		}
		expect(
			await probeThrough("unresolvable.invalid", "app.example.com"),
		).toContain("unresolvable.invalid");
	});
});
