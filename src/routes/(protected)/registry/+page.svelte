<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Boxes, Trash2 } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import CommandStrip from "#lib/components/command-strip.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";
	import { formatBytes } from "#lib/ui/formatting.js";

	const { data } = $props();

	onMount(() => title.set("Registries"));

	const host = $derived(data.status.publicHost ?? data.status.internalEndpoint);

	function imageHref(repository: string): string {
		return resolve("/(protected)/registry/images/[...repository]", {
			repository,
		});
	}
</script>

{#snippet usedBy(services: { id: string; name: string }[])}
	{#if services.length > 2}
		<span title={services.map((svc) => svc.name).join(", ")}
			>{services.length} services</span
		>
	{:else}
		{services.map((svc) => svc.name).join(", ")}
	{/if}
{/snippet}

<CommandStrip label="Sign in from a terminal" value="docker login {host}" />

{#await data.listing}
	<div aria-busy="true" class="flex flex-col gap-5">
		<Skeleton class="h-9 w-full max-w-70" />
		{#each { length: 5 }, i (i)}
			<Skeleton class="h-9 w-full" />
		{/each}
	</div>
{:then listing}
	{#if listing.unreachable}
		<Alert title="The registry isn't answering.">{listing.unreachable}</Alert>
	{:else if listing.total === 0 && !data.searched}
		<EmptyState
			icon={Boxes}
			subtitle="Images you push land here, with a copy of every image Homerun scans."
			title="Nothing in the registry yet"
		/>
	{:else}
		<div class="flex flex-col gap-5">
			<EntityToolbar placeholder="Filter images" />
			{#if listing.items.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<TableFrame label="Docker images">
					<thead>
						<tr>
							<th class="w-[40%]" scope="col">Image</th>
							<th class="w-[18%]" scope="col">Latest tag</th>
							<th class="w-[10%]" scope="col">Tags</th>
							<th class="w-[12%]" scope="col">Size</th>
							<th class="w-[12%]" scope="col">Used by</th>
							<th class="w-[8%]" scope="col"
								><span class="sr-only">Actions</span></th
							>
						</tr>
					</thead>
					<tbody>
						{#each listing.items as entry (entry.repository)}
							<tr data-row>
								<th scope="row">
									<TableName
										href={imageHref(entry.repository)}
										name={entry.repository}
									/>
								</th>
								<td>
									<span
										class="text-text font-mono text-[0.8125rem] wrap-anywhere"
										>{entry.latest ?? ""}</span
									>
								</td>
								<td>{entry.tags.length}</td>
								<td class="whitespace-nowrap">
									{entry.sizeBytes === null ? "" : formatBytes(entry.sizeBytes)}
								</td>
								<td>{@render usedBy(entry.usedBy)}</td>
								<td class="text-right!">
									<RowMenu label="Actions for {entry.repository}">
										<DropdownMenu.Item
											onSelect={() => goto(imageHref(entry.repository))}
										>
											<Boxes class="size-4" />
											See its tags
										</DropdownMenu.Item>
										<DropdownMenu.Item
											onSelect={() =>
												goto(`${imageHref(entry.repository)}#delete`)}
											variant="destructive"
										>
											<Trash2 class="size-4" />
											Delete
										</DropdownMenu.Item>
									</RowMenu>
								</td>
							</tr>
						{/each}
					</tbody>
				</TableFrame>
				<Pagination
					label="images"
					page={listing.page}
					perPage={listing.perPage}
					total={listing.total}
				/>
			{/if}
		</div>
	{/if}
{/await}
