import { describe, expect, test } from "bun:test";

import { scheduleFromCron, scheduleToCron } from "#lib/cron/schedule.js";

describe("scheduleFromCron", () => {
	test("reads the four simple patterns back", () => {
		expect(scheduleFromCron("15 * * * *")).toMatchObject({
			minute: 15,
			mode: "hourly",
		});
		expect(scheduleFromCron("0 3 * * *")).toMatchObject({
			mode: "daily",
			time: "03:00",
		});
		expect(scheduleFromCron("30 22 * * 1")).toMatchObject({
			mode: "weekly",
			time: "22:30",
			weekday: 1,
		});
		expect(scheduleFromCron("5 4 15 * *")).toMatchObject({
			dayOfMonth: 15,
			mode: "monthly",
			time: "04:05",
		});
	});

	test("keeps anything else as custom, raw text intact", () => {
		for (const cron of ["*/5 * * * *", "0 3 * * 1-5", "0 3 1 1 *", "0 3 * *"]) {
			const schedule = scheduleFromCron(cron);
			expect(schedule.mode).toBe("custom");
			expect(schedule.custom).toBe(cron);
		}
	});

	test("defaults an empty schedule to every day at 03:00", () => {
		expect(scheduleFromCron(null)).toMatchObject({
			mode: "daily",
			time: "03:00",
		});
	});
});

describe("scheduleToCron", () => {
	test("round-trip every simple pattern", () => {
		for (const cron of [
			"15 * * * *",
			"0 3 * * *",
			"30 22 * * 1",
			"5 4 15 * *",
		]) {
			expect(scheduleToCron(scheduleFromCron(cron))).toBe(cron);
		}
	});
});
