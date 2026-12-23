import { describe, expect, test } from "bun:test";

const {
	escapeRegex,
	normalizeDestination,
	normalizeSource,
	redirectRegexFor,
	REDIRECT_ROUTER_PRIORITY,
	redirectsConfig,
	splitSource,
} = await import("../../../src/lib/traefik/redirects");

const rule = (over: Partial<Parameters<typeof redirectRegexFor>[0]> = {}) => ({
	authRequired: false,
	destination: "https://new.example.com/",
	enabled: true,
	id: "abc",
	keepPath: true,
	permanent: true,
	proxy: false,
	siteId: null,
	source: "old.example.com",
	...over,
});

function apply(r: { regex: string; replacement: string }, url: string) {
	const match = new RegExp(r.regex).exec(url);
	if (!match) {
		return null;
	}
	return r.replacement
		.replace(/\$\{1\}/g, match[1] ?? "")
		.replaceAll("$$", "$");
}

describe("source parsing", () => {
	test("splits host and path prefix, lowercased, no trailing slash", () => {
		expect(splitSource("Example.com/Blog/")).toEqual({
			host: "example.com",
			pathPrefix: "/blog",
		});
		expect(normalizeSource("old.example.com")).toBe("old.example.com");
	});

	test("rejects junk", () => {
		expect(splitSource("nodot")).toBeNull();
		expect(splitSource("https://old.example.com")).toBeNull();
		expect(splitSource("example.com/a b")).toBeNull();
	});

	test("destination must be http(s)", () => {
		expect(normalizeDestination("https://x.example.com")).toBe(
			"https://x.example.com/",
		);
		expect(normalizeDestination("javascript:alert(1)")).toBeNull();
		expect(normalizeDestination("nope")).toBeNull();
	});
});

describe("redirectRegexFor", () => {
	test("escapes dots in the host", () => {
		expect(escapeRegex("a.b")).toBe("a\\.b");
		expect(redirectRegexFor(rule())?.regex).toContain("old\\.example\\.com");
	});

	test("keep path carries path and query", () => {
		const r = redirectRegexFor(rule());
		expect(r && apply(r, "https://old.example.com/a/b?x=1")).toBe(
			"https://new.example.com/a/b?x=1",
		);
		expect(r && apply(r, "https://old.example.com/")).toBe(
			"https://new.example.com/",
		);
	});

	test("does not match a lookalike host", () => {
		const r = redirectRegexFor(rule());
		expect(new RegExp(r?.regex ?? "").test("https://oldxexample.com/")).toBe(
			false,
		);
	});

	test("keep path off sends everything to the exact destination", () => {
		const r = redirectRegexFor(
			rule({ destination: "https://new.example.com/landing", keepPath: false }),
		);
		expect(r && apply(r, "https://old.example.com/a/b?x=1")).toBe(
			"https://new.example.com/landing",
		);
	});

	test("path prefix is stripped and must end on a boundary", () => {
		const r = redirectRegexFor(rule({ source: "example.com/blog" }));
		expect(r && apply(r, "https://example.com/blog/post?x=1")).toBe(
			"https://new.example.com/post?x=1",
		);
		expect(r && apply(r, "https://example.com/blog")).toBe(
			"https://new.example.com",
		);
		expect(new RegExp(r?.regex ?? "").test("https://example.com/blogger")).toBe(
			false,
		);
	});

	test("a dollar in the destination is doubled for Traefik", () => {
		const r = redirectRegexFor(
			rule({ destination: "https://x.example.com/$1", keepPath: false }),
		);
		expect(r?.replacement).toBe("https://x.example.com/$$1");
	});
});

describe("redirectsConfig", () => {
	const options = {
		authCheckUrl: (id: string) =>
			`http://homerun:3000/api/v1/auth-check?redirect=${id}`,
		certResolver: () => "le",
		entrypoint: "websecure",
	};

	test("one router and middleware per enabled redirect", () => {
		const out = redirectsConfig(
			[rule({ permanent: false }), rule({ enabled: false, id: "off" })],
			options,
		);
		const parsed = JSON.parse(out ?? "");
		expect(Object.keys(parsed.http.routers)).toEqual(["homerun-redirect-abc"]);
		const router = parsed.http.routers["homerun-redirect-abc"];
		expect(router.rule).toBe("Host(`old.example.com`)");
		expect(router.service).toBe("noop@internal");
		expect(router.tls).toEqual({ certResolver: "le" });
		expect(router.entryPoints).toEqual(["websecure"]);
		expect(router.priority).toBe(REDIRECT_ROUTER_PRIORITY);
		expect(
			parsed.http.middlewares["homerun-redirect-abc"].redirectRegex.permanent,
		).toBe(false);
	});

	test("path prefix goes into the rule; plain tls without a resolver", () => {
		const out = redirectsConfig([rule({ source: "example.com/blog" })], {
			...options,
			certResolver: () => null,
		});
		const router = JSON.parse(out ?? "").http.routers["homerun-redirect-abc"];
		expect(router.rule).toBe(
			"Host(`example.com`) && (Path(`/blog`) || PathPrefix(`/blog/`))",
		);
		expect(router.tls).toEqual({});
	});

	test("a proxy relays to the destination's origin, with no redirect middleware", () => {
		const out = redirectsConfig(
			[
				rule({
					destination: "http://192.168.1.50:8123/ignored",
					proxy: true,
					source: "ha.example.com",
				}),
			],
			options,
		);
		const parsed = JSON.parse(out ?? "");
		const router = parsed.http.routers["homerun-redirect-abc"];
		expect(router).toMatchObject({
			priority: REDIRECT_ROUTER_PRIORITY,
			rule: "Host(`ha.example.com`)",
			service: "homerun-redirect-abc",
			tls: { certResolver: "le" },
		});
		expect(router.middlewares).toBeUndefined();
		expect(parsed.http.middlewares).toBeUndefined();
		expect(parsed.http.services["homerun-redirect-abc"]).toEqual({
			loadBalancer: {
				passHostHeader: true,
				servers: [{ url: "http://192.168.1.50:8123" }],
			},
		});
	});

	test("a proxy through a site relays to the tunnel, naming the site and origin in a header", () => {
		const out = redirectsConfig(
			[
				rule({
					destination: "http://192.168.1.50:8123/ignored",
					proxy: true,
					siteId: "site1",
					source: "ha.example.com",
				}),
			],
			options,
		);
		const parsed = JSON.parse(out ?? "");
		expect(parsed.http.routers["homerun-redirect-abc"]).toMatchObject({
			middlewares: ["homerun-redirect-abc"],
			service: "homerun-redirect-abc",
		});
		expect(parsed.http.middlewares["homerun-redirect-abc"]).toEqual({
			headers: {
				customRequestHeaders: {
					"X-Homerun-Tunnel": "site1 http://192.168.1.50:8123",
				},
			},
		});
		expect(parsed.http.services["homerun-redirect-abc"]).toEqual({
			loadBalancer: {
				passHostHeader: true,
				servers: [{ url: "http://homerun-tunnel:8082" }],
			},
		});
	});

	test("a proxy with the login wall goes through forwardAuth before the site header", () => {
		const out = redirectsConfig(
			[
				rule({
					authRequired: true,
					destination: "http://192.168.1.50:3000/",
					proxy: true,
					siteId: "site1",
					source: "lan.example.com",
				}),
			],
			options,
		);
		const parsed = JSON.parse(out ?? "");
		expect(parsed.http.routers["homerun-redirect-abc"].middlewares).toEqual([
			"homerun-redirect-abc-auth",
			"homerun-redirect-abc",
		]);
		expect(parsed.http.middlewares["homerun-redirect-abc-auth"]).toEqual({
			forwardAuth: {
				address: "http://homerun:3000/api/v1/auth-check?redirect=abc",
				authResponseHeaders: [
					"X-Homerun-User",
					"X-Homerun-Email",
					"X-Homerun-Name",
				],
			},
		});
	});

	test("a proxy with the login wall from this server has forwardAuth alone", () => {
		const parsed = JSON.parse(
			redirectsConfig(
				[
					rule({
						authRequired: true,
						destination: "http://192.168.1.50:3000/",
						proxy: true,
					}),
				],
				options,
			) ?? "",
		);
		expect(parsed.http.routers["homerun-redirect-abc"].middlewares).toEqual([
			"homerun-redirect-abc-auth",
		]);
	});

	test("no forwardAuth without the login wall, nor on a plain redirect", () => {
		const off = JSON.parse(
			redirectsConfig([rule({ proxy: true, siteId: "site1" })], options) ?? "",
		);
		expect(off.http.middlewares["homerun-redirect-abc-auth"]).toBeUndefined();
		const plain = JSON.parse(
			redirectsConfig([rule({ authRequired: true })], options) ?? "",
		);
		expect(plain.http.middlewares["homerun-redirect-abc-auth"]).toBeUndefined();
		expect(plain.http.routers["homerun-redirect-abc"].middlewares).toEqual([
			"homerun-redirect-abc",
		]);
	});

	test("leaves out an empty section, which Traefik rejects with the whole directory", () => {
		const parsed = JSON.parse(redirectsConfig([rule()], options) ?? "");
		expect(Object.keys(parsed.http).toSorted()).toEqual([
			"middlewares",
			"routers",
		]);
	});

	test("nothing enabled means no file", () => {
		expect(redirectsConfig([rule({ enabled: false })], options)).toBeNull();
	});
});
