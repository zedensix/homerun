<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Activity } from "@lucide/svelte";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import TraceTable from "#lib/components/tracing/table.svelte";
	import { title } from "#lib/store/title.js";
	import { TRACE_SORTS } from "#lib/tracing/list.js";
	import { Streamed } from "#lib/ui/streamed.svelte.js";

	const { data } = $props();

	const listing = new Streamed(
		() => `monitoring:traces:${data.user.id}:${page.url.search}`,
		() => data.listing,
	);

	const none = $derived(listing.current?.total === 0 && !data.searched);

	onMount(() => title.set("Monitoring · Traces"));

	function traceHref(traceId: string): string {
		return resolve("/(protected)/monitoring/traces/[traceId]", { traceId });
	}
</script>

{#if none}
	<EmptyState
		icon={Activity}
		subtitle="Every deploy, build, scan and backup leaves one, with a span per stage."
		title="No traces yet"
	/>
{:else}
	<div class="flex flex-col gap-5">
		<EntityToolbar
			placeholder="Filter by name or trace ID"
			quick={{
				key: "status",
				label: "Status",
				options: [
					{ label: "All", value: "" },
					{ label: "With errors", value: "error" },
				],
			}}
			sorts={TRACE_SORTS}
		/>
		{#if listing.failed}
			<p class="text-text-muted py-6">Couldn't load the traces.</p>
		{:else if !listing.current}
			{#each { length: 6 }, i (i)}<Skeleton class="h-9 w-full" />{/each}
		{:else if listing.current.items.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{:else}
			<TraceTable {traceHref} traces={listing.current.items} />
			<Pagination
				label="traces"
				page={listing.current.page}
				perPage={listing.current.perPage}
				total={listing.current.total}
			/>
		{/if}
	</div>
{/if}
