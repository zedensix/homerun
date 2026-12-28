<script lang="ts">
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import SectionNav from "#lib/components/section-nav.svelte";
	import State from "#lib/components/status/state.svelte";
	import { cronJobRunTriggerLabel } from "#lib/cron/job-script.js";
	import { runState } from "#lib/operations/run-state.js";
	import { tookLabel } from "#lib/operations/time.js";
	import { getCronJobRun } from "#lib/remote/cron-runs.remote.js";

	const { children, data } = $props();

	const RUN_POLL_MS = 2000;

	const live = $derived(
		getCronJobRun({ cronJobId: data.job.id, runId: data.run.id }),
	);
	const run = $derived(live.current ?? data.run);

	onMount(() => {
		const timer = setInterval(() => {
			if (run.finishedAt === null) {
				void live.refresh();
			}
		}, RUN_POLL_MS);
		return () => clearInterval(timer);
	});

	const params = $derived({ cronJobId: data.job.id, runId: data.run.id });
	const sections = $derived([
		{
			href: resolve("/(protected)/cron-jobs/[cronJobId]/runs/[runId]", params),
			label: "Logs",
		},
		{
			href: resolve(
				"/(protected)/cron-jobs/[cronJobId]/runs/[runId]/traces",
				params,
			),
			label: "Traces",
		},
	]);

	const facts = $derived([
		{ label: "Started by", value: cronJobRunTriggerLabel(run.trigger) },
		{ label: "Started", value: run.startedAt.toLocaleString() },
		{ label: "Finished", value: run.finishedAt?.toLocaleString() },
		{ label: "Took", value: tookLabel(run.startedAt, run.finishedAt) },
		{ label: "Exit code", mono: true, value: run.exitCode?.toString() },
	]);
</script>

<div class="page">
	<PageHeader title="Run of {data.job.name}">
		{#snippet aside()}<State {...runState(run)} />{/snippet}
	</PageHeader>

	{#if run.error}<Alert title="The run failed.">{run.error}</Alert>{/if}

	<DetailColumns {facts}>
		<SectionNav label="Run sections" {sections}>
			{@render children()}
		</SectionNav>
	</DetailColumns>
</div>
