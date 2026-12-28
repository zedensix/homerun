import { describe, expect, test } from "bun:test";

import { type Box, edgePaths } from "../../../src/lib/ui/diagram-edges";

const box = (left: number, top: number): Box => ({
	bottom: top + 40,
	left,
	right: left + 100,
	top,
});

describe("edgePaths", () => {
	test("a service's arrows fan out from the middle of one side", () => {
		const boxes = new Map([
			["server", box(100, 0)],
			["db", box(300, 0)],
			["redis", box(300, 100)],
		]);
		const [toDb, toRedis] = edgePaths(
			[
				{ from: "server", to: "db" },
				{ from: "server", to: "redis" },
			],
			boxes,
		);
		expect(toDb?.d.startsWith("M 200 20 ")).toBe(true);
		expect(toDb?.d.endsWith(", 300 20")).toBe(true);
		expect(toRedis?.d.startsWith("M 200 20 ")).toBe(true);
		expect(toRedis?.d.endsWith(", 300 120")).toBe(true);
	});

	test("an arrow to a card above leaves from the top", () => {
		const boxes = new Map([
			["stremthru", box(0, 200)],
			["server", box(0, 0)],
		]);
		const [edge] = edgePaths([{ from: "stremthru", to: "server" }], boxes);
		expect(edge?.d.startsWith("M 50 200 C 50 ")).toBe(true);
		expect(edge?.d.endsWith(", 50 40")).toBe(true);
	});

	test("an arrow goes around the card standing between its ends", () => {
		const boxes = new Map([
			["worker", box(30, 200)],
			["site", box(30, 100)],
			["cache", box(30, 0)],
		]);
		const [edge] = edgePaths([{ from: "worker", to: "cache" }], boxes);
		expect(edge?.d).toBe("M 30 220 C 6 220, 6 20, 30 20");
	});

	test("cards on one row connect sideways, missing cards are dropped", () => {
		const boxes = new Map([
			["a", box(0, 0)],
			["b", box(300, 0)],
		]);
		const paths = edgePaths(
			[
				{ from: "b", to: "a" },
				{ from: "a", to: "gone" },
			],
			boxes,
		);
		expect(paths).toHaveLength(1);
		expect(paths[0]?.d.startsWith("M 300 20 C ")).toBe(true);
		expect(paths[0]?.d.endsWith(", 100 20")).toBe(true);
	});
});
