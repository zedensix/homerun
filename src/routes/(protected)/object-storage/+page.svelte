<script lang="ts">
	import { resolve } from "$app/paths";
	import { Database, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import Alert from "#lib/components/alert.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";

	import BucketTable from "./bucket-table.svelte";

	const { data } = $props();
</script>

{#if data.stores.length === 0}
	<EmptyState
		icon={Database}
		subtitle="Turn on the built-in store, or connect a provider, to create buckets."
		title="No object store yet"
	>
		<Button href={resolve("object-storage/built-in")}
			>Turn on the built-in store</Button
		>
		<Button href={resolve("object-storage/stores/new")} variant="outline"
			>Connect a store</Button
		>
	</EmptyState>
{:else}
	{#await data.listing}
		<div class="flex flex-col gap-2">
			{#each { length: 5 }, i (i)}
				<Skeleton class="h-12 w-full" />
			{/each}
		</div>
	{:then listing}
		{#each listing.failures as failure (failure.storeName)}
			<Alert title="{failure.storeName} couldn't be listed.">
				{failure.message}
			</Alert>
		{/each}
		{#if listing.rows.length > 0}
			<BucketTable rows={listing.rows} />
		{:else if listing.failures.length === 0}
			<EmptyState
				icon={Database}
				subtitle="Create one to store files over S3."
				title="No buckets yet"
			>
				<Button href={resolve("object-storage/new")}
					><Plus class="size-4" />New bucket</Button
				>
			</EmptyState>
		{/if}
	{/await}
{/if}
