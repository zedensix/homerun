import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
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
const { RedirectDTO } = await import("../../../src/lib/dto/redirect-dto");
const { SiteDTO } = await import("../../../src/lib/dto/site-dto");
const { DockerService } =
	await import("../../../src/lib/services/docker.service");
const { DomainDnsService } =
	await import("../../../src/lib/services/domain/dns.service");
const { SITE_TUNNEL_ROUTE_FILE } =
	await import("../../../src/lib/services/docker/site-tunnel/container");
const { SiteTunnelService } =
	await import("../../../src/lib/services/site-tunnel.service");

interface Pushed {
	body: {
		endpoint: string;
		sites: { newtId: string; secretHash: string; targets: string[] }[];
	};
	headers: Record<string, string>;
	method: string;
	url: string;
}

function site(id: string) {
	return { toJSON: () => ({ id, secretHash: `hash-${id}` }) };
}

function redirect(overrides: Record<string, unknown>) {
	const row = {
		destination: "http://192.168.1.50:8123",
		enabled: true,
		proxy: true,
		siteId: "s1",
		...overrides,
	};
	return { toJSON: () => row };
}

const realFetch = globalThis.fetch;
const originalTraefik = { ...config.traefik };
const originalOrigin = config.auth.origin;
let directory = "";
let sites: ReturnType<typeof site>[] = [];
let redirects: ReturnType<typeof redirect>[] = [];
let ip: string | null = null;
let answer: () => Response = () => Response.json({ connected: [] });
let pushed: Pushed[] = [];
let seen: string[][] = [];
let reconciled: (string | null)[] = [];
let logs: { level: string; message: string }[] = [];

beforeEach(async () => {
	directory = await mkdtemp(join(tmpdir(), "homerun-site-tunnel-"));
	config.traefik.dynamicConfigDir = directory;
	config.traefik.entrypoint = "websecure";
	config.traefik.certResolver = "letsencrypt";
	config.auth.origin = "https://dash.example.com";
	sites = [];
	redirects = [];
	ip = "203.0.113.7";
	answer = () => Response.json({ connected: [] });
	pushed = [];
	seen = [];
	reconciled = [];
	logs = [];
	stub(SiteDTO, "list", async () => sites);
	stub(SiteDTO, "markSeen", async (ids: string[]) => {
		seen.push(ids);
	});
	stub(RedirectDTO, "list", async () => redirects);
	stub(DomainDnsService, "publicIp", async () => ip);
	stub(DockerService, "reconcileSiteTunnel", async (token: string | null) => {
		reconciled.push(token);
	});
	globalThis.fetch = (async (url: string, init: RequestInit) => {
		pushed.push({
			body: JSON.parse(String(init.body)),
			headers: init.headers as Record<string, string>,
			method: init.method ?? "GET",
			url,
		});
		return answer();
	}) as typeof fetch;
	for (const level of ["debug", "warn"]) {
		stub(Logger.prototype, level, (message: string) => {
			logs.push({ level, message });
		});
	}
});

afterEach(async () => {
	restoreStubs();
	globalThis.fetch = realFetch;
	Object.assign(config.traefik, originalTraefik);
	config.auth.origin = originalOrigin;
	await rm(directory, { force: true, recursive: true });
});

async function exists(path: string): Promise<boolean> {
	return await stat(path).then(
		() => true,
		() => false,
	);
}

describe("SiteTunnelService.reassert", () => {
	test("with no site, removes the route and the container", async () => {
		const route = join(directory, SITE_TUNNEL_ROUTE_FILE);
		await writeFile(route, "stale");
		await SiteTunnelService.reassert();
		expect(await exists(route)).toBe(false);
		expect(reconciled).toEqual([null]);
		expect(pushed).toEqual([]);
	});

	test("runs the container, routes Newt on the dashboard host and hands it each site's proxy targets", async () => {
		sites = [site("s1"), site("s2")];
		redirects = [
			redirect({}),
			redirect({ destination: "http://192.168.1.50:8123/other" }),
			redirect({ destination: "https://10.0.0.2" }),
			redirect({ destination: "http://192.168.1.9", enabled: false }),
			redirect({ destination: "http://192.168.1.10", proxy: false }),
			redirect({ destination: "ftp://192.168.1.11" }),
			redirect({ siteId: null }),
		];
		answer = () => Response.json({ connected: ["s1"] });
		await SiteTunnelService.reassert();

		expect(reconciled).toHaveLength(1);
		expect(reconciled[0]).toEqual(expect.any(String));
		const route = JSON.parse(
			await readFile(join(directory, SITE_TUNNEL_ROUTE_FILE), "utf8"),
		);
		expect(route.http.routers["homerun-site-tunnel"].rule).toContain(
			"Host(`dash.example.com`)",
		);
		expect(pushed).toHaveLength(1);
		expect(pushed[0]?.method).toBe("PUT");
		expect(pushed[0]?.url).toEndWith("/v1/sites");
		expect(pushed[0]?.headers.Authorization).toBe(`Bearer ${reconciled[0]}`);
		expect(pushed[0]?.body).toEqual({
			endpoint: "203.0.113.7:51830",
			sites: [
				{
					newtId: "s1",
					secretHash: "hash-s1",
					targets: ["192.168.1.50:8123", "10.0.0.2:443"],
				},
				{ newtId: "s2", secretHash: "hash-s2", targets: [] },
			],
		});
		expect(seen).toEqual([["s1"]]);
	});

	test("sends no endpoint while the public address is unknown", async () => {
		sites = [site("s1")];
		ip = null;
		await SiteTunnelService.reassert();
		expect(pushed[0]?.body.endpoint).toBe("");
	});

	test("removes the route when the dashboard has no plain host, and skips it with no config directory", async () => {
		sites = [site("s1")];
		config.auth.origin = "http://localhost:5173";
		const route = join(directory, SITE_TUNNEL_ROUTE_FILE);
		await writeFile(route, "stale");
		await SiteTunnelService.reassert();
		expect(await exists(route)).toBe(false);

		config.traefik.dynamicConfigDir = "";
		await SiteTunnelService.reassert();
		expect(pushed).toHaveLength(2);
	});

	test("throws when the tunnel refuses the sites", async () => {
		sites = [site("s1")];
		answer = () => new Response("bad token", { status: 401 });
		await expect(SiteTunnelService.reassert()).rejects.toThrow(
			"The tunnel answered HTTP 401: bad token",
		);
	});
});

describe("SiteTunnelService.sync", () => {
	test("does nothing without a site", async () => {
		await SiteTunnelService.sync();
		expect(pushed).toEqual([]);
		expect(reconciled).toEqual([]);
	});

	test("hands the sites over without touching the container when the tunnel answers", async () => {
		sites = [site("s1")];
		answer = () => Response.json({ connected: [] });
		await SiteTunnelService.sync();
		expect(pushed).toHaveLength(1);
		expect(reconciled).toEqual([]);
		expect(seen).toEqual([[]]);
	});

	test("reasserts the tunnel when it can't be reached", async () => {
		sites = [site("s1")];
		let calls = 0;
		answer = () => {
			calls += 1;
			return calls === 1
				? new Response("down", { status: 502 })
				: Response.json({ connected: ["s1"] });
		};
		await SiteTunnelService.sync();
		expect(logs.some((log) => log.level === "debug")).toBe(true);
		expect(reconciled).toHaveLength(1);
		expect(pushed).toHaveLength(2);
		expect(seen).toEqual([["s1"]]);
	});

	test("logs instead of throwing when reasserting fails too", async () => {
		sites = [site("s1")];
		answer = () => new Response("down", { status: 502 });
		await SiteTunnelService.sync();
		expect(logs).toContainEqual({
			level: "warn",
			message: "Couldn't hand the sites to the tunnel",
		});
	});

	test("logs when the sites can't be read", async () => {
		stub(SiteDTO, "list", async () => {
			throw new Error("db down");
		});
		await SiteTunnelService.sync();
		expect(logs.map((log) => log.level)).toEqual(["warn"]);
	});
});
