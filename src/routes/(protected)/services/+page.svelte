<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { FolderKanban, ListChecks, Plus, Upload } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";
	import { Streamed } from "#lib/ui/streamed.svelte.js";

	import ServicesList from "./services-list.svelte";

	const { data } = $props();

	const facets = new Streamed(
		() => `services:facets:${data.user.id}`,
		() => data.facets,
	);
	const listing = new Streamed(
		() => `services:${data.user.id}:${page.url.search}`,
		() => data.listing,
	);

	let selecting = $state(false);

	const summary = $derived.by(() => {
		if (!facets.current) {
			return undefined;
		}
		const { stackCount, total } = facets.current;
		const services = `${total} ${total === 1 ? "service" : "services"}`;
		return stackCount > 0
			? `${services} in ${stackCount} ${stackCount === 1 ? "stack" : "stacks"}.`
			: `${services}.`;
	});

	onMount(() => title.set("Services"));
</script>

<div class="page">
	<PageHeader description={summary ?? "\u00a0"} title="Services">
		{#snippet actions()}
			<RowMenu class="max-md:hidden" label="More actions">
				<DropdownMenu.Item onSelect={() => (selecting = !selecting)}>
					<ListChecks class="size-4" />
					{selecting ? "Stop selecting" : "Select services"}
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => goto(resolve("services/import"))}>
					<Upload class="size-4" />
					Import a compose file
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => goto(resolve("stacks/new"))}>
					<FolderKanban class="size-4" />
					New stack
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => goto(resolve("stacks"))}>
					<FolderKanban class="size-4" />
					All stacks
				</DropdownMenu.Item>
			</RowMenu>
			<Button href={resolve("services/new")}
				><Plus class="size-4" />Deploy</Button
			>
		{/snippet}
	</PageHeader>

	{#if listing.current}
		<ServicesList
			facets={facets.current}
			filtered={data.filtered}
			listing={listing.current}
			page={data.page}
			perPage={data.perPage}
			{selecting}
			serviceDomain={data.serviceDomain}
			view={data.view}
		/>
	{:else if listing.failed}
		<p class="text-text-muted py-6">Couldn't load the services.</p>
	{:else}
		<div aria-busy="true" class="flex flex-col gap-5">
			<Skeleton class="h-9 w-full max-w-lg" />
			{#each { length: data.treeView ? 4 : 6 }, i (i)}
				<Skeleton class="h-9 w-full" />
			{/each}
		</div>
	{/if}
</div>
