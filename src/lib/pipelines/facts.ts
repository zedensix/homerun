import type { PipelineStats } from "#lib/dto/pipeline-run-dto.js";
import { formatTook } from "#lib/operations/time.js";
import { formatCount, formatPercent } from "#lib/ui/metrics-format.js";

import { formatUsd } from "./list.ts";

/** What a page says about its CI runs over the stats window, and what they cost in all. */
export function pipelineFacts(
	window: PipelineStats,
	allTime: PipelineStats,
): { label: string; value: string | null }[] {
	const took = (ms: number | null) => (ms === null ? null : formatTook(ms));
	const finished = window.succeeded + window.failed;
	return [
		{ label: "Runs", value: formatCount(window.runs) },
		{
			label: "Passed",
			value: finished ? formatPercent(window.succeeded, finished, 0) : null,
		},
		{ label: "Usually takes", value: took(window.p50Ms) },
		{ label: "Slowest 5%", value: took(window.p95Ms) },
		{ label: "Waits in queue", value: took(window.avgQueueMs) },
		{ label: "Billed minutes", value: formatCount(window.billableMinutes) },
		{ label: "Cost", value: formatUsd(window.costUsd) },
		{ label: "Cost since the start", value: formatUsd(allTime.costUsd) },
	];
}
