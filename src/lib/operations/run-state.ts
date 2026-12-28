import { timeAgo } from "#lib/ui/formatting.js";
import type { StateLook } from "#lib/ui/state.js";

import { tookLabel } from "./time.ts";

interface TimedRun {
	finishedAt: Date | null;
	startedAt: Date;
	success: boolean | null;
}

/** How a cron job's or backup's run reads: "Took 4 min", "Failed", or how long it has been going. */
export function runState(run: TimedRun): StateLook {
	if (run.success === false) {
		return { label: "Failed", tone: "bad" };
	}
	const took = tookLabel(run.startedAt, run.finishedAt) ?? "";
	return run.finishedAt
		? { label: `Took ${took}`, tone: "ok" }
		: { label: "Running", tone: "busy" };
}

/** A schedule's last run in its table: paused schedules say so, and a kind that only keeps when it ran says when. */
export function scheduleState(entry: {
	enabled: boolean;
	kind: string;
	lastRun: TimedRun | null;
}): StateLook {
	if (!entry.enabled) {
		return { label: "Paused", tone: "off" };
	}
	if (!entry.lastRun) {
		return { label: "Not run yet", tone: "off" };
	}
	return entry.kind === "redeploy"
		? { label: `Ran ${timeAgo(entry.lastRun.startedAt)}`, tone: "ok" }
		: runState(entry.lastRun);
}
