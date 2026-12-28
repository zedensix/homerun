import type { IssueStatus } from "#lib/error-tracking/event.js";
import type { StateLook } from "#lib/ui/state.js";

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
	ignored: "Ignored",
	resolved: "Resolved",
	unresolved: "Open",
};

/** What marking an issue with a status did, for a toast: "Issue resolved." */
export const ISSUE_STATUS_DONE: Record<IssueStatus, string> = {
	ignored: "ignored",
	resolved: "resolved",
	unresolved: "reopened",
};

const LEVELS: Record<string, StateLook> = {
	debug: { label: "Debug", tone: "off" },
	error: { label: "Error", tone: "bad" },
	fatal: { label: "Fatal", tone: "bad" },
	info: { label: "Info", tone: "off" },
	warning: { label: "Warning", tone: "busy" },
};

/** How an issue reads: an open one by its level, or as back when it returned after being resolved, any other by its status. */
export function issueState(issue: {
	level: string;
	regressedAt: Date | null;
	status: IssueStatus;
}): StateLook {
	if (issue.status !== "unresolved") {
		return {
			label: ISSUE_STATUS_LABELS[issue.status],
			tone: issue.status === "resolved" ? "ok" : "off",
		};
	}
	return issue.regressedAt
		? { label: "Back again", tone: "bad" }
		: (LEVELS[issue.level] ?? LEVELS.error);
}

/** How often an issue happened and to how many people: "12 times, 3 users". */
export function issueCount(count: number, users: number): string {
	const times = count === 1 ? "Once" : `${count.toLocaleString("en-US")} times`;
	return users > 0
		? `${times}, ${users.toLocaleString("en-US")} ${users === 1 ? "user" : "users"}`
		: times;
}
