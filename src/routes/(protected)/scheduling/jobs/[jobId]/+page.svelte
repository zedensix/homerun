<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import DeployLogPanel from "#lib/components/deploy/log-panel.svelte";
	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import TraceWaterfall from "#lib/components/tracing/waterfall.svelte";
	import { JOB_TYPE_LABELS } from "#lib/constants.js";
	import { tookLabel } from "#lib/operations/time.js";
	import { title } from "#lib/store/title.js";
	import { jobState } from "#lib/ui/state.js";

	const POLL_MS = 2000;

	const { data } = $props();

	const live = $derived(
		data.job.status === "queued" || data.job.status === "running",
	);

	onMount(() => title.set(data.job.title));

	$effect(() => {
		if (!live) {
			return;
		}
		const timer = setInterval(() => void refreshAll(), POLL_MS);
		return () => clearInterval(timer);
	});

	const facts = $derived([
		{ label: "Type", value: JOB_TYPE_LABELS[data.job.type] },
		{ label: "Queued", value: data.job.createdAt.toLocaleString() },
		{ label: "Started", value: data.job.startedAt?.toLocaleString() },
		{ label: "Finished", value: data.job.finishedAt?.toLocaleString() },
		{
			label: "Took",
			value: tookLabel(data.job.startedAt, data.job.finishedAt),
		},
		{ label: "Step", value: live ? data.job.stage : null },
		{
			label: "Attempt",
			value: `${data.job.attempts} of ${data.job.maxAttempts}`,
		},
		{ label: "Worker", mono: true, value: data.job.workerVersion },
	]);
</script>

<div class="page">
	<PageHeader
		description={data.job.summary ?? undefined}
		title={data.job.title}
	>
		{#snippet aside()}<State {...jobState(data.job.status)} />{/snippet}
	</PageHeader>

	{#if data.job.error}<Alert title="The job failed.">{data.job.error}</Alert
		>{/if}

	<DetailColumns {facts}>
		<PageSection class="gap-3" title="Log">
			{#if data.job.log}
				<div class="flex max-h-[75vh] flex-col">
					<DeployLogPanel
						errorMessage={null}
						fill
						log={data.job.log}
						logName="job log"
					/>
				</div>
			{:else}
				<p class="text-text-muted">
					{live
						? "It fills in as the job runs."
						: "This job didn't write anything."}
				</p>
			{/if}
		</PageSection>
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
	</DetailColumns>
</div>
