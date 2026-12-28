import type { StateLook } from "#lib/ui/state.js";

import { repoPathOf } from "./devcontainer.js";
import {
	isWorkstationBusy,
	type WorkstationState,
	workstationStateLabel,
} from "./index.js";

/** What a workstation has checked out, `owner/repo, branch`, or its image when it clones nothing. */
export function workstationSource(ws: {
	gitBranch: string | null;
	gitUrl: string | null;
	image: string;
}): string {
	if (!ws.gitUrl) {
		return ws.image;
	}
	return [repoPathOf(ws.gitUrl) ?? ws.gitUrl, ws.gitBranch]
		.filter(Boolean)
		.join(", ");
}

/** How a workstation's live state reads. */
export function workstationState(state: WorkstationState): StateLook {
	const label = workstationStateLabel(state);
	if (isWorkstationBusy(state)) {
		return { label, tone: "busy" };
	}
	if (state === "failed") {
		return { label, tone: "bad" };
	}
	return { label, tone: state === "running" ? "ok" : "off" };
}

/** How a workstation reads in the list, from what it was last asked to do and its last error. */
export function storedWorkstationState(ws: {
	desiredState: "running" | "stopped";
	lastError: string | null;
}): StateLook {
	return workstationState(ws.lastError ? "failed" : ws.desiredState);
}
