import type { StateLook } from "#lib/ui/state.js";

import type { PipelineStatus } from "./types.ts";

const LOOKS: Record<PipelineStatus, StateLook> = {
	cancelled: { label: "Cancelled", tone: "off" },
	failure: { label: "Failed", tone: "bad" },
	queued: { label: "Queued", tone: "off" },
	running: { label: "Running", tone: "busy" },
	skipped: { label: "Skipped", tone: "off" },
	success: { label: "Passed", tone: "ok" },
};

/** How a CI run's or job's status reads. */
export function pipelineState(status: PipelineStatus): StateLook {
	return LOOKS[status];
}
