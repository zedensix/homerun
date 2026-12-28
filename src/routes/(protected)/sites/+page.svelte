<script lang="ts">
	import { resolve } from "$app/paths";
	import { Cable, Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import DeleteDialog from "#lib/components/data/delete-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	const { data } = $props();

	onMount(() => title.set("Sites"));

	let deleteDialog = $state<ReturnType<typeof DeleteDialog>>();
</script>

<div class="page">
	<PageHeader
		description="Other networks Homerun can reach, like a home lab."
		title="Sites"
	>
		{#snippet actions()}
			<Button href={resolve("sites/new")}
				><Plus class="size-4" />Add a site</Button
			>
		{/snippet}
	</PageHeader>

	{#if data.sites.length === 0}
		<EmptyState
			icon={Cable}
			subtitle="Add one to publish an app that runs on another network."
			title="No sites yet"
		/>
	{:else}
		<TableFrame label="Sites">
			<thead>
				<tr>
					<th class="w-[34%]" scope="col">Site</th>
					<th class="w-[22%]" scope="col">Status</th>
					<th class="w-[24%]" scope="col">Used by</th>
					<th class="w-[12%]" scope="col">Last seen</th>
					<th class="w-[8%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each data.sites as site (site.id)}
					<tr data-row>
						<th scope="row">
							<TableName detail="Newt id {site.id}" name={site.name} />
						</th>
						<td>
							<State
								label={site.online ? "Connected" : "Offline"}
								tone={site.online ? "ok" : "off"}
							/>
						</td>
						<td>
							{site.redirects === 0
								? "Nothing"
								: site.redirects === 1
									? "1 redirect"
									: `${site.redirects} redirects`}
						</td>
						<td class="whitespace-nowrap">
							{site.lastSeenAt ? timeAgo(site.lastSeenAt) : "Never"}
						</td>
						<td>
							<RowMenu label="Actions for {site.name}">
								<DropdownMenu.Item
									onSelect={() => deleteDialog?.ask(site)}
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
	{/if}
</div>

<DeleteDialog
	bind:this={deleteDialog}
	description={(name) =>
		`${name} is disconnected, and the redirects that go through it are deleted.`}
	error="Couldn't delete the site."
	field="siteId"
	loading="Deleting the site"
	success="Site deleted."
	title="Delete this site?"
/>
