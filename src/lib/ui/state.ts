import type { StateTone } from "#lib/components/status/state.svelte";
import type { ContainerStatus, JobStatus, RevisionHealth } from "#lib/types.js";

export interface StateLook {
	label: string;
	tone: StateTone;
}

const SERVICE: Record<ContainerStatus, StateLook> = {
	failed: { label: "Failing", tone: "bad" },
	missing: { label: "Missing", tone: "bad" },
	pending: { label: "Not deployed", tone: "off" },
	pulling: { label: "Deploying", tone: "busy" },
	running: { label: "Running", tone: "ok" },
	starting: { label: "Starting", tone: "busy" },
	stopped: { label: "Stopped", tone: "off" },
};

const HEALTH: Record<RevisionHealth, StateLook> = {
	healthy: { label: "Running", tone: "ok" },
	rolled_back: { label: "Unhealthy", tone: "bad" },
	unhealthy: { label: "Unhealthy", tone: "bad" },
	watching: { label: "Checking", tone: "busy" },
};

const JOB: Record<JobStatus, StateLook> = {
	cancelled: { label: "Cancelled", tone: "off" },
	failed: { label: "Failed", tone: "bad" },
	queued: { label: "Queued", tone: "off" },
	running: { label: "Running", tone: "busy" },
	succeeded: { label: "Done", tone: "ok" },
};

/** How a service's state reads: its container status, refined by the running revision's health. */
export function serviceState(
	status: ContainerStatus,
	health: RevisionHealth | null = null,
): StateLook {
	return status === "running" && health
		? HEALTH[health]
		: (SERVICE[status] ?? SERVICE.pending);
}

const SERVICE_DETAIL: Record<ContainerStatus, string> = {
	failed: "The container exited or keeps crashing. Its logs say why.",
	missing:
		"The container is gone from the host, likely removed outside Homerun.",
	pending: "Not deployed yet.",
	pulling: "A deploy is getting its image.",
	running: "Up. Nothing checks its health.",
	starting: "The container is starting.",
	stopped: "Stopped. Start it to bring it back.",
};

const HEALTH_DETAIL: Record<RevisionHealth, string> = {
	healthy: "Up and passing its health check.",
	rolled_back: "This revision failed its health check and was rolled back.",
	unhealthy: "Up, but failing its health check.",
	watching: "Up. Its health is still being checked.",
};

/** What a service's state means, in a sentence, with the health check's own `reason` when there is one. */
export function serviceStateDetail(
	status: ContainerStatus,
	health: RevisionHealth | null = null,
	reason: string | null = null,
): string {
	if (status !== "running" || !health) {
		return SERVICE_DETAIL[status];
	}
	return reason ? `${HEALTH_DETAIL[health]} ${reason}` : HEALTH_DETAIL[health];
}

/** How a background job's status reads. */
export function jobState(status: JobStatus): StateLook {
	return JOB[status];
}

/**
 * How one deployment reads in a history: the `live` one, one still going out,
 * a failed one, or one a later deploy replaced.
 */
export function deploymentState(
	status: ContainerStatus,
	live: boolean,
	health: RevisionHealth | null = null,
): StateLook {
	if (status === "failed" || health === "unhealthy") {
		return { label: "Failed", tone: "bad" };
	}
	if (health === "rolled_back") {
		return { label: "Rolled back", tone: "bad" };
	}
	if (status === "pending" || status === "pulling" || status === "starting") {
		return { label: "Deploying", tone: "busy" };
	}
	return live
		? { label: "Live", tone: "ok" }
		: { label: "Replaced", tone: "off" };
}

/** How a revision reads: the one running stays live even when its latest redeploy failed. */
export function revisionState(revision: {
	current: boolean;
	health: RevisionHealth | null;
	status: ContainerStatus;
}): StateLook {
	const { current, health, status } = revision;
	return deploymentState(
		current && status === "failed" ? "running" : status,
		current,
		health,
	);
}
