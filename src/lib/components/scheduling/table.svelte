<script lang="ts">
	import { resolve } from "$app/paths";
	import { ExternalLink, Play, Settings, Trash2 } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { tick } from "svelte";

	import DeleteDialog from "#lib/components/data/delete-dialog.svelte";
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { scheduleState } from "#lib/operations/run-state.js";
	import { upcomingLabel } from "#lib/operations/time.js";
	import type { ScheduleEntry } from "#lib/scheduling/entries.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		entries: ScheduleEntry[];
		label: string;
	}

	const { entries, label }: Props = $props();

	const OPEN: Record<ScheduleEntry["kind"], string> = {
		backup: "Open its backups",
		"cron-job": "Open its runs",
		redeploy: "Change its schedule",
	};

	let runForm = $state<HTMLFormElement>();
	let runId = $state("");
	let deleteDialog = $state<ReturnType<typeof DeleteDialog>>();

	async function runNow(cronJobId: string) {
		runId = cronJobId;
		await tick();
		runForm?.requestSubmit();
	}

	function next(entry: ScheduleEntry): string {
		return entry.nextRun ? upcomingLabel(entry.nextRun) : "Not planned";
	}

	function lastTitle(entry: ScheduleEntry): string | undefined {
		return (
			entry.error ??
			(entry.lastRun
				? `Started ${timeAgo(entry.lastRun.startedAt)}`
				: undefined)
		);
	}
</script>

{#snippet menu(entry: ScheduleEntry)}
	<RowMenu label="Actions for {entry.name}">
		<DropdownMenu.Item>
			{#snippet child({ props })}
				<a {...props} href={entry.href}>
					<ExternalLink class="size-4" />
					{OPEN[entry.kind]}
				</a>
			{/snippet}
		</DropdownMenu.Item>
		{#if entry.cronJobId}
			{const cronJobId = $derived(entry.cronJobId)}
			<DropdownMenu.Item onSelect={() => runNow(cronJobId)}>
				<Play class="size-4" />
				Run now
			</DropdownMenu.Item>
			<DropdownMenu.Item>
				{#snippet child({ props })}
					<a
						{...props}
						href={resolve("/(protected)/cron-jobs/[cronJobId]/settings", {
							cronJobId,
						})}
					>
						<Settings class="size-4" />
						Change its schedule
					</a>
				{/snippet}
			</DropdownMenu.Item>
			<DropdownMenu.Separator />
			<DropdownMenu.Item
				onSelect={() => deleteDialog?.ask({ id: cronJobId, name: entry.name })}
				variant="destructive"
			>
				<Trash2 class="size-4" />
				Delete
			</DropdownMenu.Item>
		{/if}
	</RowMenu>
{/snippet}

<TableFrame class="max-md:hidden" {label}>
	<thead>
		<tr>
			<th class="w-[34%]" scope="col">Name</th>
			<th class="w-[22%]" scope="col">Runs</th>
			<th class="w-[20%]" scope="col">Last run</th>
			<th class="w-[16%]" scope="col">Next run</th>
			<th class="w-[8%]" scope="col"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each entries as entry (entry.id)}
			<tr data-row>
				<th scope="row">
					<TableName
						detail={entry.detail ?? undefined}
						href={entry.href}
						name={entry.name}
					/>
				</th>
				<td>{entry.runs}</td>
				<td title={lastTitle(entry)}><State {...scheduleState(entry)} /></td>
				<td class="whitespace-nowrap">{next(entry)}</td>
				<td>{@render menu(entry)}</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>

<MobileList
	items={entries.map((entry) => ({
		detail: entry.runs,
		href: entry.href,
		id: entry.id,
		name: entry.name,
		note: next(entry),
		state: scheduleState(entry),
	}))}
>
	{#snippet trailing(item)}
		{const entry = $derived(entries.find((row) => row.id === item.id))}
		{#if entry}{@render menu(entry)}{/if}
	{/snippet}
</MobileList>

<form
	bind:this={runForm}
	action="{resolve('cron-jobs')}?/runNow"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't queue that run.",
			loading: "Queueing the run",
			success: "Run queued.",
		}),
	)}
>
	<input name="jobId" type="hidden" value={runId} />
</form>

<DeleteDialog
	action="{resolve('cron-jobs')}?/delete"
	bind:this={deleteDialog}
	description={(name) => `Delete "${name}"? Its run history goes with it.`}
	error="Couldn't delete that cron job."
	field="jobId"
	loading="Deleting the cron job"
	success="Cron job deleted."
	title="Delete cron job"
/>
