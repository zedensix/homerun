<script lang="ts">
	import { resolve } from "$app/paths";

	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import {
		type CronJobRunTrigger,
		cronJobRunTriggerLabel,
	} from "#lib/cron/job-script.js";
	import { runState } from "#lib/operations/run-state.js";
	import { clock, dayLabel } from "#lib/operations/time.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	interface RunRow {
		cronJobId: string;
		error: string | null;
		exitCode: number | null;
		finishedAt: Date | null;
		id: string;
		/** The cron job it ran, when the table mixes several. */
		jobName?: string;
		startedAt: Date;
		success: boolean | null;
		trigger: CronJobRunTrigger | null;
	}

	const { label, runs }: { label: string; runs: RunRow[] } = $props();

	const mixed = $derived(runs.some((run) => run.jobName));

	function name(run: RunRow): string {
		return run.jobName ?? `${dayLabel(run.startedAt)}, ${clock(run.startedAt)}`;
	}

	function href(run: RunRow): string {
		return resolve("/(protected)/cron-jobs/[cronJobId]/runs/[runId]", {
			cronJobId: run.cronJobId,
			runId: run.id,
		});
	}
</script>

<TableFrame class="max-md:hidden" {label}>
	<thead>
		<tr>
			<th class="w-[34%]" scope="col">{mixed ? "Cron job" : "Run"}</th>
			<th class="w-[22%]" scope="col">Status</th>
			<th class="w-[20%]" scope="col">Started by</th>
			<th class="w-[12%]" scope="col">Exit code</th>
			<th class="w-[12%]" scope="col">Started</th>
		</tr>
	</thead>
	<tbody>
		{#each runs as run (run.id)}
			<tr data-row>
				<th scope="row"
					><TableName
						detail={run.error ?? undefined}
						href={href(run)}
						name={name(run)}
					/></th
				>
				<td><State {...runState(run)} /></td>
				<td>{cronJobRunTriggerLabel(run.trigger)}</td>
				<td class="tabular-nums">{run.exitCode ?? ""}</td>
				<td class="whitespace-nowrap" title={run.startedAt.toLocaleString()}
					>{timeAgo(run.startedAt)}</td
				>
			</tr>
		{/each}
	</tbody>
</TableFrame>
<MobileList
	items={runs.map((run) => ({
		detail: run.error ?? cronJobRunTriggerLabel(run.trigger),
		href: href(run),
		id: run.id,
		name: name(run),
		note: timeAgo(run.startedAt),
		state: runState(run),
	}))}
/>
