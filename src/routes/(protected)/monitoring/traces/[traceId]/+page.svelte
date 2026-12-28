<script lang="ts">
	import { onMount } from "svelte";

	import CopyButton from "#lib/components/copy/button.svelte";
	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import TraceWaterfall from "#lib/components/tracing/waterfall.svelte";
	import { title } from "#lib/store/title.js";
	import {
		buildWaterfall,
		formatSpanDuration,
		STATUS_ERROR,
	} from "#lib/tracing/waterfall.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	const { data } = $props();

	const layout = $derived(buildWaterfall(data.spans));
	const name = $derived(layout.rows[0]?.span.name || "Unnamed span");
	const errors = $derived(
		data.spans.filter((span) => span.statusCode === STATUS_ERROR).length,
	);

	onMount(() => title.set("Monitoring · Trace"));
</script>

<div class="page">
	<PageHeader title={name}>
		{#snippet aside()}
			<State
				label={errors ? `${errors} ${errors === 1 ? "error" : "errors"}` : "OK"}
				tone={errors ? "bad" : "ok"}
			/>
		{/snippet}
		{#snippet description()}
			<span class="flex items-center gap-1 font-mono text-xs break-all">
				{data.traceId}
				<CopyButton label="trace id" value={data.traceId} />
			</span>
		{/snippet}
	</PageHeader>

	<DetailColumns
		facts={[
			{ label: "Took", value: formatSpanDuration(layout.totalMs) },
			{
				label: "Started",
				value: layout.startMs ? timeAgo(new Date(layout.startMs)) : null,
			},
			{
				label: "From",
				value: [...new Set(data.spans.map((span) => span.serviceName))].join(
					", ",
				),
			},
			{ label: "Spans", value: String(data.spans.length) },
		]}
	>
		<PageSection title="Timeline">
			<TraceWaterfall spans={data.spans} />
		</PageSection>
	</DetailColumns>
</div>
