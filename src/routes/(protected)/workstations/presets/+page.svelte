<script lang="ts">
	import { resolve } from "$app/paths";
	import { Layers, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import Mark from "#lib/components/mark.svelte";
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { workstationSource } from "#lib/workstation/rows.js";

	const { data } = $props();

	onMount(() => title.set("Workstation presets"));

	const rows = $derived(
		data.presets.map((preset) => ({
			changed: timeAgo(preset.updatedAt),
			detail: preset.description,
			href: resolve("/(protected)/workstations/presets/[presetId]", {
				presetId: preset.id,
			}),
			id: preset.id,
			name: preset.name,
			source: workstationSource(preset),
			use: `${resolve("workstations/new")}?preset=${encodeURIComponent(preset.id)}`,
		})),
	);
</script>

<div class="page">
	<PageHeader
		description="Saved settings to start a workstation from."
		title="Presets"
	>
		{#snippet actions()}
			<Button href={resolve("workstations/presets/new")}
				><Plus class="size-4" />New preset</Button
			>
		{/snippet}
	</PageHeader>

	{#if rows.length === 0}
		<EmptyState
			icon={Layers}
			subtitle="Save a workstation's settings as a preset from its Settings tab, or make one here."
			title="No presets yet"
		/>
	{:else}
		<TableFrame class="max-md:hidden" label="Presets">
			<thead>
				<tr>
					<th class="w-[40%]" scope="col">Name</th>
					<th class="w-[30%]" scope="col">Starts with</th>
					<th class="w-[16%]" scope="col">Changed</th>
					<th class="w-[14%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each rows as preset (preset.id)}
					<tr data-row>
						<th scope="row">
							<TableName
								name={preset.name}
								detail={preset.detail}
								href={preset.href}
							>
								{#snippet mark()}<Mark name={preset.name} />{/snippet}
							</TableName>
						</th>
						<td>{preset.source}</td>
						<td>{preset.changed}</td>
						<td class="text-right!">
							<Button
								aria-label="Use {preset.name}"
								href={preset.use}
								variant="outline">Use</Button
							>
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
		<MobileList items={rows} />
	{/if}
</div>
