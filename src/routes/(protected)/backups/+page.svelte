<script lang="ts">
	import { resolve } from "$app/paths";
	import { HardDrive } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import { dayAndTime, volumeBackupState } from "#lib/backup/volume-state.js";
	import BackupsShell from "#lib/components/backups/shell.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import State from "#lib/components/status/state.svelte";
	import VolumeSize from "#lib/components/storage/volume-size.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { getVolumeSizes } from "#lib/remote/volume-sizes.remote.js";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Backups"));

	const sizes = $derived(getVolumeSizes(data.volumes.map((vol) => vol.id)));

	/** How long copies of a volume are kept, and where. */
	function kept(
		destination: { keep: number | null; name: string } | null,
	): string {
		if (!destination) {
			return "Not set";
		}
		return destination.keep
			? `${destination.keep} on ${destination.name}`
			: `All on ${destination.name}`;
	}
</script>

<BackupsShell active="volumes" summary={data.summary}>
	{#if data.listed === 0}
		<EmptyState
			icon={HardDrive}
			subtitle="Mount a volume into a service, then turn its backups on."
			title="Nothing to back up yet"
		>
			<Button href={resolve("storage")} variant="outline">Open Volumes</Button>
		</EmptyState>
	{:else}
		<div class="flex flex-col gap-5">
			<EntityToolbar
				placeholder="Filter volumes"
				quick={{
					key: "show",
					label: "Filter volumes",
					options: [
						{ count: data.listed, label: "All", value: "" },
						{ count: data.unbacked, label: "No backup", value: "unbacked" },
					],
				}}
			/>

			{#if data.volumes.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<TableFrame label="Volume backups">
					<thead>
						<tr>
							<th class="w-[32%]" scope="col">Volume</th>
							<th class="w-[20%]" scope="col">Last backup</th>
							<th class="w-[12%]" scope="col">Size</th>
							<th class="w-[22%]" scope="col">Kept</th>
							<th class="w-[14%]" scope="col"
								><span class="sr-only">Actions</span></th
							>
						</tr>
					</thead>
					<tbody>
						{#each data.volumes as vol (vol.id)}
							{const href = $derived(
								resolve("/(protected)/storage/[volumeId]", {
									volumeId: vol.id,
								}),
							)}
							<tr data-row>
								<th scope="row">
									<TableName
										detail={vol.users.join(", ") || "Not used"}
										{href}
										name={vol.name}
									/>
								</th>
								<td>
									<State
										title={vol.nextRunAt
											? `Next: ${dayAndTime(vol.nextRunAt)}`
											: undefined}
										{...volumeBackupState({
											backupEnabled: vol.backupEnabled,
											error: vol.outcome?.error ?? null,
											failed: vol.outcome?.failed ?? false,
											lastSuccessAt: vol.outcome?.lastSuccessAt ?? null,
											used: vol.users.length > 0,
										})}
									/>
								</td>
								<td>
									<VolumeSize
										size={sizes.current?.find((row) => row.id === vol.id)}
									/>
								</td>
								<td>{kept(vol.backupEnabled ? vol.destination : null)}</td>
								<td
									><div class="flex justify-end">
										{#if vol.destination}
											<a
												class="text-accent relative z-10 font-semibold hover:underline"
												aria-label="Restore {vol.name}"
												href="{href}#restore">Restore</a
											>
										{:else}
											<Button
												class="relative z-10"
												aria-label="Set up backups for {vol.name}"
												{href}
												size="sm"
												variant="outline">Set up</Button
											>
										{/if}
									</div></td
								>
							</tr>
						{/each}
					</tbody>
				</TableFrame>
				<Pagination
					label="volumes"
					page={data.page}
					perPage={data.perPage}
					total={data.total}
				/>
			{/if}
		</div>
	{/if}
</BackupsShell>
