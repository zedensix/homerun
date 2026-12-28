<script lang="ts">
	import { resolve } from "$app/paths";
	import { CloudUpload, Pencil, Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import {
		describeDestination,
		DESTINATION_TYPE_LABELS,
	} from "#lib/backup/destinations.js";
	import CapacityBar from "#lib/components/backups/capacity-bar.svelte";
	import BackupsShell from "#lib/components/backups/shell.svelte";
	import DeleteDialog from "#lib/components/data/delete-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Backup destinations"));

	let deleteDialog = $state<ReturnType<typeof DeleteDialog>>();
</script>

<BackupsShell active="destinations" summary={data.summary}>
	{#snippet actions()}
		<Button href={resolve("s3-destinations/new")}
			><Plus class="size-4" />New destination</Button
		>
	{/snippet}

	{#if data.total === 0 && !data.filtered}
		<EmptyState
			icon={CloudUpload}
			subtitle="A bucket, a NAS or another server your backups are sent to."
			title="No destinations yet"
		>
			<Button href={resolve("s3-destinations/new")}
				><Plus class="size-4" />New destination</Button
			>
		</EmptyState>
	{:else}
		<div class="flex flex-col gap-5">
			<EntityToolbar placeholder="Filter destinations" />

			{#if data.destinations.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<TableFrame label="Backup destinations">
					<thead>
						<tr>
							<th class="w-[40%]" scope="col">Destination</th>
							<th class="w-[12%]" scope="col">Used by</th>
							<th class="w-[16%]" scope="col">Kept</th>
							<th class="w-[24%]" scope="col">Space</th>
							<th class="w-[8%]" scope="col"
								><span class="sr-only">Actions</span></th
							>
						</tr>
					</thead>
					<tbody>
						{#each data.destinations as dest (dest.id)}
							{const href = $derived(
								resolve("/(protected)/s3-destinations/[destinationId]", {
									destinationId: dest.id,
								}),
							)}
							<tr data-row>
								<th scope="row">
									<TableName
										detail={describeDestination(dest)}
										{href}
										name={dest.name}
									/>
								</th>
								<td>
									{dest.volumeCount === 0
										? "Nothing"
										: `${dest.volumeCount} ${dest.volumeCount === 1 ? "volume" : "volumes"}`}
								</td>
								<td>
									{dest.backupKeep ? `Newest ${dest.backupKeep}` : "All"}
								</td>
								<td>
									{#if dest.type === "s3"}
										{DESTINATION_TYPE_LABELS[dest.type]}
									{:else}
										<CapacityBar
											capacity={dest.capacity}
											checkedAt={dest.capacityCheckedAt}
											error={dest.capacityError}
											thresholdPercent={dest.capacityAlertPercent}
										/>
									{/if}
								</td>
								<td class="text-right">
									<RowMenu label="Actions for {dest.name}">
										<DropdownMenu.Item>
											{#snippet child({ props })}
												<a {...props} {href}><Pencil class="size-4" />Edit</a>
											{/snippet}
										</DropdownMenu.Item>
										<DropdownMenu.Separator />
										<DropdownMenu.Item
											onSelect={() => deleteDialog?.ask(dest)}
											variant="destructive"
										>
											<Trash2 class="size-4" />Delete
										</DropdownMenu.Item>
									</RowMenu>
								</td>
							</tr>
						{/each}
					</tbody>
				</TableFrame>
				<Pagination
					label="destinations"
					page={data.page}
					perPage={data.perPage}
					total={data.total}
				/>
			{/if}
		</div>
	{/if}
</BackupsShell>

<DeleteDialog
	bind:this={deleteDialog}
	description={(name) =>
		`Delete "${name}"? Volumes backed up there will have no destination.`}
	error="Couldn't delete the destination. A volume may still use it."
	field="destinationId"
	loading="Deleting the destination"
	success="Destination deleted."
	title="Delete backup destination"
/>
