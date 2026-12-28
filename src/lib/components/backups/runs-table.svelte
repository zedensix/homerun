<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { ChevronRight } from "@lucide/svelte";

	import { dayAndTime } from "#lib/backup/volume-state.js";
	import BackupCancelButton from "#lib/components/backups/cancel-button.svelte";
	import DeployLogPanel from "#lib/components/deploy/log-panel.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { formatDuration } from "#lib/resource/incidents.js";
	import { formatBytes } from "#lib/ui/formatting.js";

	interface Run {
		error: string | null;
		finishedAt: Date | null;
		id: string;
		key: string | null;
		kind: string;
		log: string;
		sizeBytes: number | null;
		startedAt: Date;
		success: boolean | null;
		/** What uses the volume, under its name. */
		usedBy?: string;
		volumeId: string;
		volumeName?: string;
	}

	interface Props {
		runs: Run[];
		/** Names the volume of each run, for a list across volumes. */
		showVolume?: boolean;
	}

	const { runs, showVolume = false }: Props = $props();

	let openId = $state<string | null>(null);

	/** Opens a run's log, or closes it when it already is. */
	function toggle(id: string) {
		openId = openId === id ? null : id;
	}

	$effect(() => {
		if (!runs.some((run) => run.success === null)) {
			return;
		}
		const timer = setInterval(() => refreshAll(), 3000);
		return () => clearInterval(timer);
	});
</script>

{#snippet toggler(run: Run, label: string)}
	<button
		class="text-text relative z-10 flex h-9 cursor-pointer items-center gap-2 font-medium"
		aria-expanded={openId === run.id}
		aria-label="Log of this {run.kind}"
		onclick={() => toggle(run.id)}
		type="button"
	>
		<ChevronRight
			class="text-text-subtle size-3.5 shrink-0 {openId === run.id
				? 'rotate-90'
				: ''}"
		/>
		{label}
	</button>
{/snippet}

<TableFrame label="Backup runs">
	<thead>
		<tr>
			{#if showVolume}<th class="w-[28%]" scope="col">Volume</th>{/if}
			<th class="w-[22%]" scope="col">Started</th>
			<th class="w-[12%]" scope="col">What</th>
			<th class="w-[12%]" scope="col">Took</th>
			<th class="w-[12%]" scope="col">Size</th>
			<th class="w-[14%]" scope="col">Status</th>
			<th scope="col"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each runs as run (run.id)}
			<tr data-row>
				{#if showVolume}
					<th scope="row">
						<TableName
							detail={run.usedBy}
							href={resolve("/(protected)/storage/[volumeId]", {
								volumeId: run.volumeId,
							})}
							name={run.volumeName ?? ""}
						/>
					</th>
				{/if}
				<td>{@render toggler(run, dayAndTime(run.startedAt))}</td>
				<td title={run.key ?? undefined}>
					{run.kind === "restore" ? "Restore" : "Backup"}
				</td>
				<td class="whitespace-nowrap">
					{#if run.finishedAt}
						{formatDuration(
							new Date(run.finishedAt).getTime() -
								new Date(run.startedAt).getTime(),
						)}
					{/if}
				</td>
				<td class="whitespace-nowrap">
					{run.sizeBytes === null ? "" : formatBytes(run.sizeBytes)}
				</td>
				<td>
					{#if run.success === null}
						<State label="Running" tone="busy" />
					{:else if run.success}
						<State label="Done" tone="ok" />
					{:else}
						<State label="Failed" title={run.error ?? undefined} tone="bad" />
					{/if}
				</td>
				<td>
					{#if run.success === null}
						<span class="relative z-10 flex justify-end">
							<BackupCancelButton kind={run.kind} runId={run.id} />
						</span>
					{/if}
				</td>
			</tr>
			{#if openId === run.id}
				<tr>
					<td colspan={showVolume ? 7 : 6}>
						{#if run.log || run.error}
							<div class="-mx-5 -mb-3">
								<DeployLogPanel
									errorMessage={run.error}
									log={run.log}
									logName="{run.kind} log"
								/>
							</div>
						{:else}
							{run.success === null
								? "Waiting for the first line."
								: "No log was kept for this run."}
						{/if}
					</td>
				</tr>
			{/if}
		{/each}
	</tbody>
</TableFrame>
