<script lang="ts">
	import { resolve } from "$app/paths";
	import { HardDrive, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import DeleteDialog from "#lib/components/data/delete-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar, {
		type FilterGroup,
	} from "#lib/components/entity/toolbar.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import DeleteBackupsOption from "#lib/components/storage/delete-backups-option.svelte";
	import { ListSelection } from "#lib/list/selection.svelte.js";
	import { title } from "#lib/store/title.js";

	import BulkBar from "./bulk-bar.svelte";
	import VolumesTable from "./volumes-table.svelte";

	const { data } = $props();

	onMount(() => title.set("Volumes"));

	const filters: FilterGroup[] = [
		{
			key: "kind",
			label: "Kind",
			options: [
				{ label: "Bind mount", value: "bind" },
				{ label: "Docker volume", value: "volume" },
			],
		},
		{
			key: "backup",
			label: "Backups",
			options: [
				{ label: "Enabled", value: "on" },
				{ label: "Disabled", value: "off" },
			],
		},
	];

	const selection = new ListSelection(() => data.volumes.map((vol) => vol.id));
	let selecting = $state(false);
	let deleteBackups = $state(false);
	let deletingBackedUp = $state(false);
	let deleteDialog = $state<ReturnType<typeof DeleteDialog>>();
</script>

<div class="page">
	<PageHeader
		description="Files your services keep between deploys."
		title="Volumes"
	>
		{#snippet actions()}
			<Button href={resolve("storage/new")}
				><Plus class="size-4" />New volume</Button
			>
		{/snippet}
	</PageHeader>

	{#if data.counts.all === 0}
		<EmptyState
			icon={HardDrive}
			subtitle="Create one, then mount it from a service's Volumes tab."
			title="No volumes yet"
		>
			<Button href={resolve("storage/new")}
				><Plus class="size-4" />New volume</Button
			>
		</EmptyState>
	{:else}
		<div class="flex flex-col gap-5 {selection.count > 0 ? 'pb-20' : ''}">
			<EntityToolbar
				{filters}
				placeholder="Filter volumes"
				quick={{
					key: "show",
					label: "Filter volumes",
					options: [
						{ count: data.counts.all, label: "All", value: "" },
						{
							count: data.counts.unbacked,
							label: "No backup",
							value: "unbacked",
						},
						{ count: data.counts.unused, label: "Not used", value: "unused" },
					],
				}}
			/>

			{#if data.volumes.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<VolumesTable
					ondelete={(volume) => {
						deleteBackups = false;
						deletingBackedUp = volume.s3DestinationId !== null;
						deleteDialog?.ask(volume);
					}}
					{selection}
					volumes={data.volumes}
					bind:selecting
				/>
				<Pagination
					label="volumes"
					page={data.page}
					perPage={data.perPage}
					total={data.total}
				/>
			{/if}
		</div>
	{/if}
</div>

<BulkBar
	backedUp={data.volumes.some(
		(vol) => vol.s3DestinationId && selection.has(vol.id),
	)}
	{selection}
/>

<DeleteDialog
	bind:this={deleteDialog}
	description={(name) =>
		`Delete "${name}"? Services using it will need a redeploy.`}
	error="Couldn't delete the volume."
	field="volumeId"
	fields={{ deleteBackups: deleteBackups ? "on" : "" }}
	loading="Deleting the volume"
	success={(result) =>
		result?.backupsQueued
			? "Volume deleted. Its backups are being deleted."
			: "Volume deleted."}
	title="Delete volume"
>
	{#if deletingBackedUp}
		<DeleteBackupsOption
			label="Also delete its backups"
			bind:checked={deleteBackups}
		/>
	{/if}
</DeleteDialog>
