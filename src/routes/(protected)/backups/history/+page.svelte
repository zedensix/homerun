<script lang="ts">
	import { History } from "@lucide/svelte";
	import { onMount } from "svelte";

	import BackupRunsTable from "#lib/components/backups/runs-table.svelte";
	import BackupsShell from "#lib/components/backups/shell.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar, {
		type FilterGroup,
	} from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Backup history"));

	const filters: FilterGroup[] = [
		{
			key: "kind",
			label: "Kind",
			options: [
				{ label: "Backup", value: "backup" },
				{ label: "Restore", value: "restore" },
			],
		},
	];
</script>

<BackupsShell active="history" summary={data.summary}>
	{#if data.total === 0 && !data.filtered}
		<EmptyState
			icon={History}
			subtitle="Every backup and restore shows up here once it starts."
			title="No runs yet"
		/>
	{:else}
		<div class="flex flex-col gap-5">
			<EntityToolbar
				{filters}
				placeholder="Filter by volume or error"
				quick={{
					key: "outcome",
					label: "Filter by outcome",
					options: [
						{ label: "All", value: "" },
						{ label: "Failed", value: "failed" },
						{ label: "Running", value: "running" },
						{ label: "Done", value: "success" },
					],
				}}
			/>
			{#if data.runs.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<BackupRunsTable runs={data.runs} showVolume />
				<Pagination
					label="runs"
					page={data.page}
					perPage={data.perPage}
					total={data.total}
				/>
			{/if}
		</div>
	{/if}
</BackupsShell>
