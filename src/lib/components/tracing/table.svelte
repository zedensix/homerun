<script lang="ts">
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import {
		formatSpanDuration,
		type TraceSummary,
	} from "#lib/tracing/waterfall.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import type { StateLook } from "#lib/ui/state.js";

	interface Props {
		traceHref: (traceId: string) => string;
		traces: TraceSummary[];
	}

	const { traceHref, traces }: Props = $props();

	function look(trace: TraceSummary): StateLook {
		return trace.errorCount > 0
			? {
					label: `${trace.errorCount} ${trace.errorCount === 1 ? "error" : "errors"}`,
					tone: "bad",
				}
			: { label: "OK", tone: "ok" };
	}

	function name(trace: TraceSummary): string {
		return trace.rootName || "Unnamed span";
	}
</script>

<TableFrame class="max-md:hidden" label="Traces, newest first">
	<thead>
		<tr>
			<th class="w-[40%]" scope="col">Trace</th>
			<th class="w-[16%]" scope="col">Status</th>
			<th class="w-[16%]" scope="col">Took</th>
			<th class="w-[12%]" scope="col">Spans</th>
			<th class="w-[16%]" scope="col">Started</th>
		</tr>
	</thead>
	<tbody>
		{#each traces as trace (trace.traceId)}
			<tr data-row title={trace.traceId}>
				<th scope="row">
					<TableName
						detail={trace.serviceName}
						href={traceHref(trace.traceId)}
						name={name(trace)}
					/>
				</th>
				<td><State {...look(trace)} /></td>
				<td class="whitespace-nowrap tabular-nums"
					>{formatSpanDuration(trace.durationMs)}</td
				>
				<td class="tabular-nums">{trace.spanCount}</td>
				<td
					class="whitespace-nowrap"
					title={new Date(trace.startTime).toLocaleString()}
					>{timeAgo(trace.startTime)}</td
				>
			</tr>
		{/each}
	</tbody>
</TableFrame>

<MobileList
	items={traces.map((trace) => ({
		detail: `${formatSpanDuration(trace.durationMs)}, ${trace.spanCount} spans`,
		href: traceHref(trace.traceId),
		id: trace.traceId,
		name: name(trace),
		note: timeAgo(trace.startTime),
		state: look(trace),
	}))}
/>
