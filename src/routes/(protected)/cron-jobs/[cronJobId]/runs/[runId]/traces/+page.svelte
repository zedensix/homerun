<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Activity } from "@lucide/svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import TraceWaterfall from "#lib/components/tracing/waterfall.svelte";

	const POLL_MS = 2000;
	const SETTLE_MS = 30_000;

	const { data } = $props();

	const awaitingTrace = $derived(
		data.traces.length === 0 &&
			data.run.jobId !== null &&
			(data.run.finishedAt === null ||
				Date.now() - new Date(data.run.finishedAt).getTime() < SETTLE_MS),
	);

	$effect(() => {
		if (!awaitingTrace) {
			return;
		}
		const timer = setInterval(() => void refreshAll(), POLL_MS);
		return () => clearInterval(timer);
	});
</script>

{#if data.traces.length > 0}
	{#each data.traces as trace, index (trace.traceId)}
		<PageSection
			class="gap-3"
			title={data.traces.length > 1 ? `Trace, attempt ${index + 1}` : "Trace"}
		>
			{#snippet action()}
				<a
					class="text-accent font-semibold hover:underline"
					href={resolve("/(protected)/monitoring/traces/[traceId]", {
						traceId: trace.traceId,
					})}>Open the trace</a
				>
			{/snippet}
			<TraceWaterfall spans={trace.spans} />
		</PageSection>
	{/each}
{:else if data.run.jobId === null}
	<EmptyState
		icon={Activity}
		subtitle="This run is from before runs remembered their queue job, so its trace can't be found."
		title="No trace for this run"
	/>
{:else if awaitingTrace}
	<EmptyState
		icon={Activity}
		subtitle="The worker writes the run's trace a few seconds after it finishes."
		title="Waiting for the trace"
	/>
{:else}
	<EmptyState
		icon={Activity}
		subtitle="It's past the time Homerun keeps traces, or the run wrote none."
		title="No trace for this run"
	/>
{/if}
