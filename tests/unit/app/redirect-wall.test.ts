import { afterEach, describe, expect, mock, test } from "bun:test";

import { restoreStubs, stub } from "../support/stub";

mock.module("$app/env", () => ({
	browser: false,
	building: false,
	dev: false,
}));

const { RedirectDTO } = await import("../../../src/lib/dto/redirect-dto");
const { forgetRedirectWalls, redirectGateKey, redirectIdOf, redirectWall } =
	await import("../../../src/lib/server/gate/redirect-wall");
const { gateTarget } = await import("../../../src/lib/server/gate/target");

const row = {
	authRequired: true,
	id: "r1",
	proxy: true,
	source: "lan.example.com",
	userId: "owner",
};

afterEach(() => {
	restoreStubs();
	forgetRedirectWalls();
});

describe("redirect wall", () => {
	test("its gate key round-trips and doesn't claim other keys", () => {
		expect(redirectIdOf(redirectGateKey("r1"))).toBe("r1");
		expect(redirectIdOf("workstation:w1")).toBeNull();
		expect(redirectIdOf("service-id")).toBeNull();
	});

	test("opens to the owner alone, at the source", () => {
		expect(redirectWall(row)).toEqual({
			authAllowedEmails: [],
			authAllowedGroups: [],
			authAllowedUserIds: [],
			authProviders: [],
			authRequired: true,
			domains: ["lan.example.com"],
			key: "redirect:r1",
			name: "lan.example.com",
			ownerId: "owner",
		});
	});

	test("is off on a plain redirect", () => {
		expect(redirectWall({ ...row, proxy: false }).authRequired).toBe(false);
	});

	test("gateTarget resolves a redirect key, and a gone redirect to null", async () => {
		stub(RedirectDTO, "get", async (id: string) =>
			id === "r1" ? ({ toJSON: () => row } as never) : null,
		);
		expect((await gateTarget("redirect:r1"))?.ownerId).toBe("owner");
		expect(await gateTarget("redirect:gone")).toBeNull();
	});
});
