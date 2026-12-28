<script lang="ts">
	import { resolve } from "$app/paths";
	import { Siren } from "@lucide/svelte";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar, {
		type FilterGroup,
	} from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import { RESOURCE_KINDS, RESOURCE_LABELS } from "#lib/resource/thresholds.js";
	import { title } from "#lib/store/title.js";

	import IncidentsTable from "./incidents-table.svelte";
	import WatchedHosts from "./watched-hosts.svelte";

	const { data } = $props();

	onMount(() => title.set("Monitoring · Incidents"));

	const hostNames = $derived(
		new Map(data.hosts.map((host) => [host.id, host.name])),
	);

	const filters = $derived<FilterGroup[]>([
		{
			key: "host",
			label: "Host",
			options: [
				{ label: "This server", value: "local" },
				...data.hosts.map((host) => ({ label: host.name, value: host.id })),
			],
		},
		{
			key: "resource",
			label: "Resource",
			options: RESOURCE_KINDS.map((kind) => ({
				label: RESOURCE_LABELS[kind],
				value: kind,
			})),
		},
		{
			key: "level",
			label: "Limit",
			options: [
				{ label: "Hard limit", value: "hard" },
				{ label: "Soft limit", value: "soft" },
			],
		},
	]);
</script>

{#if data.total === 0 && !data.filtered}
	<EmptyState
		icon={Siren}
		subtitle="One opens when the CPU, memory or disk stays past the limit set in Settings."
		title="No incidents yet"
	/>
{:else}
	<div class="flex flex-col gap-5">
		<EntityToolbar
			{filters}
			placeholder="Filter by what caused it"
			quick={{
				key: "status",
				label: "Status",
				options: [
					{ label: "All", value: "" },
					{ label: "Ongoing", value: "open" },
					{ label: "Over", value: "resolved" },
				],
			}}
		/>
		{#if data.incidents.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{:else}
			<IncidentsTable {hostNames} incidents={data.incidents} />
			<Pagination
				label="incidents"
				page={data.page}
				perPage={data.perPage}
				total={data.total}
			/>
		{/if}
	</div>
{/if}

<WatchedHosts hosts={data.hosts} watched={data.watched} />
