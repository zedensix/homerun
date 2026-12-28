const DAY_MS = 86_400_000;

/** Milliseconds the way someone would say them: "48 s", "1 min 14 s", "2 h 5 min". */
export function formatTook(ms: number): string {
	const seconds = Math.max(0, Math.round(ms / 1000));
	if (seconds < 60) {
		return `${seconds} s`;
	}
	const minutes = Math.floor(seconds / 60);
	if (minutes < 60) {
		return seconds % 60
			? `${minutes} min ${String(seconds % 60).padStart(2, "0")} s`
			: `${minutes} min`;
	}
	return minutes % 60
		? `${Math.floor(minutes / 60)} h ${minutes % 60} min`
		: `${minutes / 60} h`;
}

/** How long something ran, "20 s so far" while it still does, or null when it never started. */
export function tookLabel(
	startedAt: Date | null,
	finishedAt: Date | null,
	now = Date.now(),
): string | null {
	if (!startedAt) {
		return null;
	}
	return finishedAt
		? formatTook(finishedAt.getTime() - startedAt.getTime())
		: `${formatTook(now - startedAt.getTime())} so far`;
}

/** Whole days from `now`'s day to `date`'s in the viewer's time zone: 0 today, -1 yesterday, 1 tomorrow. */
export function daysFrom(date: Date, now = new Date()): number {
	const midnight = (at: Date) =>
		Date.UTC(at.getFullYear(), at.getMonth(), at.getDate());
	return Math.round((midnight(date) - midnight(now)) / DAY_MS);
}

/** The day a list groups `date` under: "Today", "Yesterday", "Monday" in the last week, then "Dec 19". */
export function dayLabel(date: Date, now = new Date()): string {
	const days = daysFrom(date, now);
	if (days === 0) {
		return "Today";
	}
	if (days === -1) {
		return "Yesterday";
	}
	if (days === 1) {
		return "Tomorrow";
	}
	if (Math.abs(days) < 7) {
		return date.toLocaleDateString("en-US", { weekday: "long" });
	}
	return date.toLocaleDateString("en-US", {
		day: "numeric",
		month: "short",
		...(date.getFullYear() === now.getFullYear()
			? {}
			: { year: "numeric" as const }),
	});
}

/** A time of day as `HH:MM`, on a 24-hour clock. */
export function clock(date: Date): string {
	return date.toLocaleTimeString("en-GB", {
		hour: "2-digit",
		minute: "2-digit",
	});
}

/** When something will happen: "15:00" today, "Tomorrow, 03:00", "Sunday, 04:00", then the date. */
export function upcomingLabel(date: Date, now = new Date()): string {
	const label = dayLabel(date, now);
	return label === "Today" ? clock(date) : `${label}, ${clock(date)}`;
}
