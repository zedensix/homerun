import { describe, expect, test } from "bun:test";

import {
	clockTime,
	formatChange,
	formatCount,
	formatMb,
	formatMs,
	formatPercent,
	shortCount,
} from "#lib/ui/metrics-format.js";

describe("metric formatting", () => {
	test("switches to the bigger unit past its threshold", () => {
		expect(formatMs(49.4)).toBe("49 ms");
		expect(formatMs(1500)).toBe("1.50 s");
		expect(formatMb(512)).toBe("512 MB");
		expect(formatMb(1536)).toBe("1.50 GB");
		expect(formatCount(950)).toBe("950");
	});

	test("shows a dash when there's nothing to show", () => {
		expect(formatMs(null)).toBe("—");
		expect(formatMb(null)).toBe("—");
		expect(formatPercent(1, 0)).toBe("—");
		expect(formatPercent(1, 4)).toBe("25.0%");
	});

	test("shortens a chart's scale", () => {
		expect(shortCount(950)).toBe("950");
		expect(shortCount(1500)).toBe("1.5k");
		expect(shortCount(2_000_000)).toBe("2m");
		expect(clockTime(Date.now())).toMatch(/^\d\d:\d\d$/);
	});
});

describe("formatChange", () => {
	test("says which way is good news", () => {
		expect(formatChange(80, 100, { higherIsBetter: false })).toEqual({
			direction: "better",
			text: "−20.0%",
		});
		expect(formatChange(120, 100, { higherIsBetter: false })?.direction).toBe(
			"worse",
		);
		expect(formatChange(120, 100, { higherIsBetter: null })?.direction).toBe(
			"same",
		);
		expect(
			formatChange(1.4, 1, { higherIsBetter: false, points: true })?.text,
		).toBe("+0.40 pts");
	});

	test("has nothing to compare without a previous value", () => {
		expect(formatChange(1, null, { higherIsBetter: true })).toBeNull();
		expect(formatChange(1, 0, { higherIsBetter: true })).toBeNull();
	});
});
