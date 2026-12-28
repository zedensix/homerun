<script lang="ts">
	import { ExternalLink } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import TraceWaterfall from "#lib/components/tracing/waterfall.svelte";
	import { formatTook } from "#lib/operations/time.js";
	import { formatUsd } from "#lib/pipelines/list.js";
	import { pipelineState } from "#lib/pipelines/state.js";
	import { isFinished } from "#lib/pipelines/types.js";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	const { data } = $props();
	const run = $derived(data.run);
	const jobs = $derived([...run.jobs].sort((a, b) => b.attempt - a.attempt));

	onMount(() =>
		title.set(`${data.runCrumb.name} · ${data.repository.fullName}`),
	);

	const heading = $derived(run.title?.split("\n")[0] || data.runCrumb.name);
	const took = (ms: number | null) => (ms === null ? null : formatTook(ms));

	const facts = $derived([
		{ label: "Workflow", value: data.runCrumb.name },
		{ label: "Branch", value: run.branch },
		{ label: "Commit", mono: true, value: run.commitSha?.slice(0, 7) },
		{ label: "Started by", value: run.actor },
		{ label: "On", value: run.event },
		{ label: "Started", value: timeAgo(run.createdAt) },
		{ label: "Took", value: took(run.durationMs) },
		{ label: "Waited in queue", value: took(run.queueMs) },
		{ label: "Attempt", value: String(run.attempt) },
		{ label: "Billed minutes", value: String(run.billableMinutes) },
		{ label: "Cost", value: formatUsd(run.costUsd) },
	]);

	const traceNote = $derived(
		!isFinished(run.status)
			? "The trace shows up once the run finishes."
			: run.traceExported
				? "This run's trace is past the time Homerun keeps them."
				: "The trace is exported on the next sync.",
	);
</script>

<div class="page">
	<PageHeader title={heading}>
		{#snippet aside()}<State {...pipelineState(run.status)} />{/snippet}
		{#snippet actions()}
			{#if run.url}
				<Button
					href={run.url}
					rel="noopener noreferrer"
					target="_blank"
					variant="outline"
				>
					<ExternalLink class="size-4" />
					Open on the provider
				</Button>
			{/if}
		{/snippet}
	</PageHeader>

	<DetailColumns {facts}>
		<TableFrame label="Jobs, latest attempt first" minWidth="32rem">
			<thead>
				<tr>
					<th class="w-[44%]" scope="col">
						<h2 class="section-title">Jobs</h2>
					</th>
					<th class="w-[18%] align-bottom" scope="col">Status</th>
					<th class="w-[16%] align-bottom" scope="col">Took</th>
					<th class="w-[14%] align-bottom" scope="col">Cost</th>
					<th class="w-[8%]" scope="col"><span class="sr-only">Link</span></th>
				</tr>
			</thead>
			<tbody>
				{#each jobs as job, index (index)}
					<tr class={job.attempt === run.attempt ? "" : "opacity-60"}>
						<th scope="row">
							<TableName
								detail={[
									job.stage,
									job.runner ?? job.labels.join(", "),
									run.attempt > 1 ? `attempt ${job.attempt}` : null,
								]
									.filter(Boolean)
									.join(", ")}
								name={job.name}
							/>
						</th>
						<td><State {...pipelineState(job.status)} /></td>
						<td class="whitespace-nowrap tabular-nums"
							>{took(job.durationMs) ?? ""}</td
						>
						<td class="tabular-nums" title="{job.billableMinutes} minutes"
							>{formatUsd(job.costUsd)}</td
						>
						<td class="text-right">
							{#if job.url}
								<a
									class="text-text-muted hover:text-text inline-flex"
									aria-label="Open {job.name} on the provider"
									href={job.url}
									rel="noopener noreferrer"
									target="_blank"
								>
									<ExternalLink class="size-4" />
								</a>
							{/if}
						</td>
					</tr>
				{:else}
					<tr>
						<td class="text-text-muted" colspan="5">No job reported yet.</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>

		<PageSection title="Trace">
			{#if data.spans.length}
				<TraceWaterfall spans={data.spans} />
			{:else}
				<p class="text-text-muted">{traceNote}</p>
			{/if}
		</PageSection>
	</DetailColumns>
</div>
