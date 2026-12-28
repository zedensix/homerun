<script lang="ts">
	import { resolve } from "$app/paths";
	import { ArrowLeft } from "@lucide/svelte";
	import { onMount } from "svelte";

	import CopyButton from "#lib/components/copy/button.svelte";
	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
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

	onMount(() => title.set(`${data.serviceLabel} · Trace`));

	const layout = $derived(buildWaterfall(data.spans));
	const errors = $derived(
		data.spans.filter((span) => span.statusCode === STATUS_ERROR).length,
	);
	const facts = $derived([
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
	]);
</script>

<div class="flex min-w-0 flex-col gap-1">
	<a
		class="text-text-subtle hover:text-text inline-flex w-fit items-center gap-1 text-xs"
		href={resolve("/(protected)/services/[serviceId]/observability/traces", {
			serviceId: data.service.id,
		})}
	>
		<ArrowLeft class="size-3.5" />
		All traces
	</a>
	<div class="flex flex-wrap items-center gap-x-3.5 gap-y-1">
		<h2 class="text-text text-lg leading-7 font-bold wrap-anywhere">
			{layout.rows[0]?.span.name || "Unnamed span"}
		</h2>
		<State
			label={errors ? `${errors} ${errors === 1 ? "error" : "errors"}` : "OK"}
			tone={errors ? "bad" : "ok"}
		/>
	</div>
	<p
		class="text-text-muted flex items-center gap-1 font-mono text-[0.8125rem] break-all"
	>
		{data.traceId}
		<CopyButton label="trace id" value={data.traceId} />
	</p>
</div>

<DetailColumns {facts}>
	<PageSection title="Timeline">
		<TraceWaterfall spans={data.spans} />
	</PageSection>
</DetailColumns>
