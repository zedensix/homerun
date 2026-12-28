<script lang="ts">
	import { resolve } from "$app/paths";
	import { Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import PageSection from "#lib/components/page/section.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";

	import DecisionsTable from "./decisions-table.svelte";

	const { data } = $props();
</script>

<PageSection
	description="CrowdSec's own bans and the ones Homerun sent it."
	title="Decisions in force"
>
	{#snippet action()}
		{#if data.canWrite}
			<Button
				href={resolve("/(protected)/monitoring/crowdsec/new")}
				variant="outline"
			>
				<Plus class="size-4" />
				New decision
			</Button>
		{/if}
	{/snippet}
	{#await data.decisions}
		{#each { length: 3 }, i (i)}<Skeleton class="h-9 w-full" />{/each}
	{:then decisions}
		{#if decisions?.error}
			<p class="text-bad">{decisions.error}</p>
		{:else if !decisions?.total}
			<p class="text-text-muted">No decision in force.</p>
		{:else}
			<DecisionsTable
				canWrite={data.canWrite}
				decisions={decisions.items}
				label="Decisions in force"
			/>
			<Pagination
				label="decisions"
				page={data.page}
				perPage={data.perPage}
				total={decisions.total}
			/>
			{#if decisions.truncated}
				<p class="text-text-subtle text-xs">
					Only the newest alerts' decisions are counted, CrowdSec holds more.
				</p>
			{/if}
		{/if}
	{/await}
</PageSection>
