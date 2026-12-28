import { describe, expect, test } from "bun:test";

import {
	filterSchedules,
	nextRun,
	type ScheduleEntry,
	scheduleWords,
} from "#lib/scheduling/entries.js";

describe("scheduleWords", () => {
	test("says what a simple schedule does", () => {
		expect(scheduleWords("0 * * * *")).toBe("Every hour");
		expect(scheduleWords("15 * * * *")).toBe("Every hour at :15");
		expect(scheduleWords("0 3 * * *")).toBe("Every day at 03:00");
		expect(scheduleWords("0 13 * * 1-5")).toBe("Weekdays at 13:00");
		expect(scheduleWords("30 22 * * 1")).toBe("Mondays at 22:30");
		expect(scheduleWords("5 4 15 * *")).toBe("Day 15 of the month at 04:05");
		expect(scheduleWords("*/5 * * * *")).toBe("Every 5 minutes");
	});

	test("keeps an expression it can't put into words", () => {
		expect(scheduleWords("0 3 1,15 * *")).toBe("0 3 1,15 * *");
	});
});

function entry(name: string, over: Partial<ScheduleEntry> = {}): ScheduleEntry {
	return {
		cronJobId: null,
		detail: null,
		enabled: true,
		error: null,
		href: `/${name}`,
		id: name,
		kind: "backup",
		lastRun: null,
		name,
		nextRun: null,
		runs: "Every hour",
		...over,
	};
}

describe("filterSchedules", () => {
	const failed = { finishedAt: null, startedAt: new Date(0), success: false };
	const entries = [
		entry("paused", { enabled: false, lastRun: failed }),
		entry("late", { nextRun: new Date(2000) }),
		entry("soon", { lastRun: failed, nextRun: new Date(1000) }),
	];

	test("puts the soonest first and paused ones last", () => {
		expect(filterSchedules(entries, "", "").entries.map((e) => e.id)).toEqual([
			"soon",
			"late",
			"paused",
		]);
	});

	test("counts under the search, not under the status", () => {
		const result = filterSchedules(entries, " SO", "paused");
		expect(result.entries).toEqual([]);
		expect(result.counts).toEqual({ failed: 1, paused: 0, total: 1 });
	});

	test("a paused schedule is never a failed one", () => {
		expect(
			filterSchedules(entries, "", "failed").entries.map((e) => e.id),
		).toEqual(["soon"]);
	});
});

describe("nextRun", () => {
	test("is null when the schedule is off", () => {
		const now = new Date("2026-01-05T10:20:00.000Z");
		expect(nextRun("0 * * * *", false, now)).toBeNull();
		expect(nextRun(null, true, now)).toBeNull();
		expect(nextRun("0 * * * *", true, now)?.getTime()).toBe(
			new Date("2026-01-05T11:00:00.000Z").getTime(),
		);
	});
});
