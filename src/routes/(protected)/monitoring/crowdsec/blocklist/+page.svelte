<script lang="ts">
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";

	import DecisionsTable from "../decisions-table.svelte";

	const { data } = $props();
</script>

<PageSection
	description="Addresses other CrowdSec users reported, blocked here too."
	title="Community blocklist"
>
	<EntityToolbar placeholder="Filter by address or scenario" />
	{#await data.blocklist}
		{#each { length: 3 }, i (i)}<Skeleton class="h-9 w-full" />{/each}
	{:then blocklist}
		{#if blocklist?.error}
			<p class="text-bad">{blocklist.error}</p>
		{:else if !blocklist?.total}
			<p class="text-text-muted">
				{data.searched
					? "Nothing matches. Try another word or show all."
					: "The community blocklist is empty."}
			</p>
		{:else}
			<DecisionsTable
				canWrite={data.canWrite}
				decisions={blocklist.items}
				label="Community blocklist"
			/>
			<Pagination
				label="addresses"
				page={data.page}
				perPage={data.perPage}
				total={blocklist.total}
			/>
		{/if}
	{/await}
</PageSection>
