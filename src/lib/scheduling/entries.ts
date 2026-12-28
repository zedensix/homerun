import { scheduleFromCron, WEEKDAYS } from "#lib/cron/schedule.js";
import { nextCronRun } from "#lib/services/cron/expression.js";

export type ScheduleKind = "backup" | "cron-job" | "redeploy";

/** How the last run went, whatever kind of thing ran. */
export interface LastRun {
	finishedAt: Date | null;
	/** Null while it still runs, or when nothing records how it went. */
	success: boolean | null;
	startedAt: Date;
}

/** One thing on a timer, as a row of the schedules table. */
export interface ScheduleEntry {
	/** What it runs, or runs on. */
	detail: string | null;
	enabled: boolean;
	/** What went wrong in the last run. */
	error: string | null;
	href: string;
	/** The cron job's id, for its own actions; null for the other kinds. */
	cronJobId: string | null;
	id: string;
	kind: ScheduleKind;
	lastRun: LastRun | null;
	name: string;
	nextRun: Date | null;
	/** The schedule in words. */
	runs: string;
}

export type ScheduleStatus = "failed" | "paused";

const EVERY_MINUTES = /^\*\/(\d+) \* \* \* \*$/;
const WEEKDAY_TIMES = /^(\d+) (\d+) \* \* 1-5$/;

/** A cron expression in a table's words: "Every day at 03:00", "Weekdays at 13:00", "Every hour"; the expression itself when it isn't a simple one. */
export function scheduleWords(cron: string): string {
	const text = cron.trim().replace(/\s+/g, " ");
	if (text === "* * * * *") {
		return "Every minute";
	}
	const minutes = EVERY_MINUTES.exec(text)?.[1];
	if (minutes) {
		return `Every ${minutes} minutes`;
	}
	const weekdays = WEEKDAY_TIMES.exec(text);
	if (weekdays) {
		const [, minute = "", hour = ""] = weekdays;
		return `Weekdays at ${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
	}
	const schedule = scheduleFromCron(text);
	switch (schedule.mode) {
		case "hourly":
			return schedule.minute === 0
				? "Every hour"
				: `Every hour at :${String(schedule.minute).padStart(2, "0")}`;
		case "daily":
			return `Every day at ${schedule.time}`;
		case "weekly":
			return `${WEEKDAYS[schedule.weekday]}s at ${schedule.time}`;
		case "monthly":
			return `Day ${schedule.dayOfMonth} of the month at ${schedule.time}`;
		default:
			return text;
	}
}

/** Whether the entry belongs under a status filter: a failed last run, or a schedule turned off. */
export function hasScheduleStatus(
	entry: ScheduleEntry,
	status: ScheduleStatus,
): boolean {
	return status === "paused"
		? !entry.enabled
		: entry.enabled && entry.lastRun?.success === false;
}

/** The rows a search and a status filter leave, soonest first and paused ones last, with how many each status has under that search. */
export function filterSchedules(
	entries: ScheduleEntry[],
	q: string,
	status: string,
): {
	counts: { failed: number; paused: number; total: number };
	entries: ScheduleEntry[];
} {
	const needle = q.trim().toLowerCase();
	const found = entries.filter((entry) =>
		`${entry.name} ${entry.detail ?? ""} ${entry.runs}`
			.toLowerCase()
			.includes(needle),
	);
	const shown =
		status === "failed" || status === "paused"
			? found.filter((entry) => hasScheduleStatus(entry, status))
			: found;
	return {
		counts: {
			failed: found.filter((entry) => hasScheduleStatus(entry, "failed"))
				.length,
			paused: found.filter((entry) => hasScheduleStatus(entry, "paused"))
				.length,
			total: found.length,
		},
		entries: shown.toSorted(
			(a, b) =>
				(a.nextRun?.getTime() ?? Number.POSITIVE_INFINITY) -
					(b.nextRun?.getTime() ?? Number.POSITIVE_INFINITY) ||
				a.name.localeCompare(b.name),
		),
	};
}

/** When a schedule is due next, null when it's off or never fires. */
export function nextRun(
	cron: string | null,
	enabled: boolean,
	now: Date,
): Date | null {
	return enabled && cron ? nextCronRun(cron, now) : null;
}
