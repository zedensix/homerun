<script lang="ts">
	import { resolve } from "$app/paths";
	import { ArrowRightLeft, Pencil, Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import DeleteDialog from "#lib/components/data/delete-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import RedirectToggle from "#lib/components/redirects/toggle.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	type RedirectRow = (typeof data.redirects)[number];

	onMount(() => title.set("Redirects"));

	let deleteDialog = $state<ReturnType<typeof DeleteDialog>>();

	/** Where a proxied redirect's requests leave from, and whether it asks to sign in. */
	function proxyDetail(item: RedirectRow): string {
		const from = item.siteId
			? `Through ${data.siteNames[item.siteId] ?? "a site"}`
			: "From this server";
		return item.authRequired ? `${from}, login wall` : from;
	}
</script>

<div class="page">
	<PageHeader
		description="Send an address somewhere else, with no container."
		title="Redirects"
	>
		{#snippet actions()}
			<Button href={resolve("redirects/new")}
				><Plus class="size-4" />New redirect</Button
			>
		{/snippet}
	</PageHeader>

	{#if data.total === 0 && !data.filtered}
		<EmptyState
			icon={ArrowRightLeft}
			subtitle="Add one to send an old address to its new home."
			title="No redirects yet"
		/>
	{:else}
		<div class="flex flex-col gap-5">
			<EntityToolbar
				placeholder="Filter by address"
				quick={{
					key: "state",
					label: "Filter redirects",
					options: [
						{ label: "All", value: "" },
						{ label: "Off", value: "off" },
					],
				}}
			/>

			{#if data.redirects.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<TableFrame label="Redirects">
					<thead>
						<tr>
							<th class="w-[28%]" scope="col">From</th>
							<th class="w-[32%]" scope="col">To</th>
							<th class="w-[22%]" scope="col">How</th>
							<th class="w-[10%]" scope="col">On</th>
							<th class="w-[8%]" scope="col"
								><span class="sr-only">Actions</span></th
							>
						</tr>
					</thead>
					<tbody>
						{#each data.redirects as item (item.id)}
							{const href = $derived(
								resolve("/(protected)/redirects/[redirectId]", {
									redirectId: item.id,
								}),
							)}
							<tr data-row>
								<th scope="row"><TableName {href} name={item.source} /></th>
								<td class="font-mono text-xs wrap-anywhere">
									{item.destination}
								</td>
								<td>
									<TableName
										detail={item.proxy
											? proxyDetail(item)
											: item.permanent
												? "Permanent"
												: "Temporary"}
										name={item.proxy ? "Proxy" : "Redirect"}
									/>
								</td>
								<td><RedirectToggle redirect={item} /></td>
								<td>
									<RowMenu label="Actions for {item.source}">
										<DropdownMenu.Item>
											{#snippet child({ props })}
												<a {...props} {href}><Pencil class="size-4" />Edit</a>
											{/snippet}
										</DropdownMenu.Item>
										<DropdownMenu.Item
											onSelect={() =>
												deleteDialog?.ask({ id: item.id, name: item.source })}
											variant="destructive"
										>
											<Trash2 class="size-4" />Delete
										</DropdownMenu.Item>
									</RowMenu>
								</td>
							</tr>
						{/each}
					</tbody>
				</TableFrame>

				<Pagination
					label="redirects"
					page={data.page}
					perPage={data.perPage}
					total={data.total}
				/>
			{/if}
		</div>
	{/if}
</div>

<DeleteDialog
	bind:this={deleteDialog}
	description={(name) => `${name} stops going anywhere.`}
	error="Couldn't delete the redirect."
	field="redirectId"
	loading="Deleting the redirect"
	success="Redirect deleted."
	title="Delete this redirect?"
/>
