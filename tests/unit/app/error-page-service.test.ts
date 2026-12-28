import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { restoreStubs, stub } from "../support/stub";

mock.module("$app/env", () => ({
	browser: false,
	building: false,
	dev: false,
}));

const { InstanceSettingsDTO } =
	await import("../../../src/lib/dto/instance-settings/dto");
const { JobDTO } = await import("../../../src/lib/dto/job-dto");
const { ServiceDTO } = await import("../../../src/lib/dto/service/dto");
const { StackDTO } = await import("../../../src/lib/dto/stack-dto");
const { config, serviceDomain } = await import("../../../src/lib/config");
const { ErrorPageService } =
	await import("../../../src/lib/services/error/page.service");
const { ScaleToZeroService } =
	await import("../../../src/lib/services/scale-to-zero.service");
const { DEFAULT_ERROR_PAGES, ERROR_PAGE_HEADER } =
	await import("../../../src/lib/traefik/error-pages");

let swarmServiceId: string | null = "swarm-1";
let jobStatus = "running";
let sleepingSince: Date | null = null;
let wakes = true;

beforeEach(() => {
	swarmServiceId = "swarm-1";
	jobStatus = "running";
	sleepingSince = null;
	wakes = true;
	config.baseDomain = "example.com";
	const row = () => ({
		containerId: null,
		defaultDomainEnabled: true,
		domains: [],
		id: "svc-1",
		primaryDomain: null,
		scaleToZeroMinutes: sleepingSince ? 15 : null,
		sleepingSince,
		slug: "app",
		stackId: null,
		swarmServiceId,
		wokenAt: null,
	});
	stub(InstanceSettingsDTO, "get", () =>
		Promise.resolve({ errorPages: DEFAULT_ERROR_PAGES }),
	);
	stub(ServiceDTO, "list", () =>
		Promise.resolve([{ id: "svc-1", toJSON: row }]),
	);
	stub(StackDTO, "list", () =>
		Promise.resolve([{ id: "stack-1", slug: "tools" }]),
	);
	stub(JobDTO, "listActiveForServices", () =>
		Promise.resolve([{ status: jobStatus, type: "deploy" }]),
	);
	stub(ScaleToZeroService, "isWaking", () => false);
	stub(ScaleToZeroService, "wake", () => Promise.resolve(wakes));
});

afterEach(restoreStubs);

const visit = (status: number, host = `app.${serviceDomain()}`) =>
	ErrorPageService.respond(status, host);

describe("ErrorPageService", () => {
	test("a service whose only copy a deploy is replacing answers 503, not 404", async () => {
		const response = await visit(404);
		expect(response.status).toBe(503);
		expect(response.headers.get("Retry-After")).toBe("2");
		expect(response.headers.get(ERROR_PAGE_HEADER)).toBe("404");
		const html = await response.text();
		expect(html).toContain('http-equiv="refresh" content="2"');
		expect(html).toContain("Temporarily unavailable");
	});

	test("a first deploy is still on its way", async () => {
		swarmServiceId = null;
		const response = await visit(404);
		expect(response.status).toBe(404);
		expect(await response.text()).toContain("Almost there");
	});

	test("a stopped service whose deploy is only queued stays a 404", async () => {
		jobStatus = "queued";
		expect((await visit(404)).status).toBe(404);
	});

	test("a host no service has stays a 404", async () => {
		expect((await visit(404, "nobody.example.org")).status).toBe(404);
	});

	test("a gateway error during a deploy keeps its own status and marker", async () => {
		const response = await visit(502);
		expect(response.status).toBe(502);
		expect(response.headers.get(ERROR_PAGE_HEADER)).toBe("502");
	});

	test("a sleeping service is woken and the visitor sent back to the same URL", async () => {
		sleepingSince = new Date();
		const response = await ErrorPageService.respond(
			404,
			`app.${serviceDomain()}`,
			null,
			{ replacedPath: "/inbox", search: "?page=2" },
		);
		expect(response.status).toBe(307);
		expect(response.headers.get("Location")).toBe("/inbox?page=2");
	});

	test("a wake that doesn't make it shows the waking page", async () => {
		sleepingSince = new Date();
		wakes = false;
		const response = await ErrorPageService.respond(
			404,
			`app.${serviceDomain()}`,
			null,
			{ replacedPath: "/inbox", search: "" },
		);
		expect(response.status).toBe(503);
		expect(response.headers.get(ERROR_PAGE_HEADER)).toBe("503");
		expect(await response.text()).toContain("Waking up");
	});
});
