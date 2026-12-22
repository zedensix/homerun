import { describe, expect, test } from "bun:test";

const { DASHBOARD_ROUTER_PRIORITY } =
	await import("../../../src/lib/services/docker/dashboard");
const { siteTarget, siteTunnelRouteConfig } =
	await import("../../../src/lib/services/docker/site-tunnel/container");

describe("siteTunnelRouteConfig", () => {
	test("routes Newt's two paths on the dashboard host, above the dashboard router", () => {
		const parsed = JSON.parse(
			siteTunnelRouteConfig({
				certResolver: "le",
				entrypoint: "websecure",
				host: "dash.example.com",
			}),
		);
		const router = parsed.http.routers["homerun-site-tunnel"];
		expect(router.priority).toBeGreaterThan(DASHBOARD_ROUTER_PRIORITY);
		expect(router.rule).toBe(
			"Host(`dash.example.com`) && (Path(`/api/v1/ws`) || Path(`/api/v1/auth/newt/get-token`))",
		);
		expect(router.tls).toEqual({ certResolver: "le" });
	});
});

describe("siteTarget", () => {
	test("fills in the scheme's default port", () => {
		expect(siteTarget("http://192.168.1.50/x")).toBe("192.168.1.50:80");
		expect(siteTarget("https://192.168.1.50")).toBe("192.168.1.50:443");
		expect(siteTarget("http://192.168.1.50:8123")).toBe("192.168.1.50:8123");
		expect(siteTarget("ftp://192.168.1.50")).toBeNull();
	});
});
