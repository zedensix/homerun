<script lang="ts">
	import { resolve } from "$app/paths";
	import { LaptopMinimal, Layers, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar, {
		type FilterGroup,
	} from "#lib/components/entity/toolbar.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import WorkstationTable from "#lib/components/workstation/table.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Workstations"));

	const TOOLBAR_FROM = 8;

	const filters: FilterGroup[] = [
		{
			key: "state",
			label: "Status",
			options: [
				{ label: "Running", value: "running" },
				{ label: "Stopped", value: "stopped" },
			],
		},
	];
</script>

<div class="page">
	<PageHeader
		description="Dev machines you open in the browser."
		title="Workstations"
	>
		{#snippet actions()}
			<RowMenu label="More actions">
				<DropdownMenu.Item>
					{#snippet child({ props })}
						<a {...props} href={resolve("workstations/presets")}>
							<Layers class="size-4" />Presets
						</a>
					{/snippet}
				</DropdownMenu.Item>
			</RowMenu>
			<Button href={resolve("workstations/new")}
				><Plus class="size-4" />New workstation</Button
			>
		{/snippet}
	</PageHeader>

	{#if data.total === 0 && !data.filtered}
		<EmptyState
			icon={LaptopMinimal}
			subtitle="VS Code in the browser, with your repository already cloned. Only you see yours."
			title="No workstations yet"
		/>
	{:else}
		<div class="flex flex-col gap-5">
			{#if data.filtered || data.total >= TOOLBAR_FROM}
				<EntityToolbar {filters} placeholder="Search workstations" />
			{/if}
			{#if data.workstations.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<WorkstationTable workstations={data.workstations} />
			{/if}
			<Pagination
				label="workstations"
				page={data.page}
				perPage={data.perPage}
				total={data.total}
			/>
		</div>
	{/if}
</div>
