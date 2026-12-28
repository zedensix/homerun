<script lang="ts">
	import { resolve } from "$app/paths";
	import { History } from "@lucide/svelte";
	import { onMount } from "svelte";

	import DeployLogPanel from "#lib/components/deploy/log-panel.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import RunsTable from "#lib/components/scheduling/runs-table.svelte";
	import State from "#lib/components/status/state.svelte";
	import { latestCronJobRun } from "#lib/cron/job-script.js";
	import { runState } from "#lib/operations/run-state.js";
	import { getCronJobRuns } from "#lib/remote/cron-runs.remote.js";

	const { data } = $props();

	const RUN_POLL_MS = 2000;

	const live = $derived(getCronJobRuns(data.job.id));
	const activity = $derived(
		live.current ?? { active: data.active, runs: data.runs },
	);
	const latest = $derived(
		latestCronJobRun(activity.runs, activity.active?.id ?? null),
	);
	const polling = $derived(
		latest.waiting || activity.runs.some((run) => run.finishedAt === null),
	);

	onMount(() => {
		const timer = setInterval(() => {
			if (polling) {
				void live.refresh();
			}
		}, RUN_POLL_MS);
		return () => clearInterval(timer);
	});
</script>

{#if latest.run || latest.waiting}
	<PageSection class="gap-4" title="Latest run">
		{#snippet action()}
			{#if latest.run}
				<a
					class="text-accent font-semibold hover:underline"
					href={resolve("/(protected)/cron-jobs/[cronJobId]/runs/[runId]", {
						cronJobId: data.job.id,
						runId: latest.run.id,
					})}>Open the run</a
				>
			{/if}
		{/snippet}
		<div class="flex flex-wrap items-center gap-x-6 gap-y-2">
			{#if latest.run}
				<State {...runState(latest.run)} />
				{#if latest.run.exitCode !== null}
					<span class="text-text-muted">Exit code {latest.run.exitCode}</span>
				{/if}
			{:else}
				<State
					label={activity.active?.status === "running" ? "Starting" : "Queued"}
					tone="busy"
				/>
			{/if}
		</div>
		{#if latest.run && (latest.run.output || latest.run.error)}
			<DeployLogPanel
				errorMessage={latest.run.error}
				log={latest.run.output ?? ""}
				logName="run output"
			/>
		{:else}
			<p class="text-text-muted">
				{latest.run?.finishedAt
					? "This run didn't print anything."
					: "The output shows up here as the run prints it."}
			</p>
		{/if}
	</PageSection>
{/if}

{#if activity.runs.length > 0}
	<PageSection class="gap-3" title="All runs">
		<RunsTable label="Runs, newest first" runs={activity.runs} />
	</PageSection>
{:else if !latest.waiting}
	<EmptyState
		icon={History}
		subtitle="They show up here with their output once the schedule fires or you press Run now."
		title="No runs yet"
	/>
{/if}
