<script lang="ts">
	import { resolve } from "$app/paths";
	import { Pencil, Plug, Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import DeleteDialog from "#lib/components/data/delete-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let deleteDialog = $state<ReturnType<typeof DeleteDialog>>();
</script>

<div class="page">
	<PageHeader
		description="The accounts Homerun changes your DNS records through."
		title="DNS providers"
	>
		{#snippet actions()}
			<Button href={resolve("dns/providers/new")}
				><Plus class="size-4" />Connect a provider</Button
			>
		{/snippet}
	</PageHeader>

	{#if data.connections.length === 0}
		<EmptyState
			icon={Plug}
			subtitle="Cloudflare, Route 53, Hetzner, Namecheap and others."
			title="No DNS provider yet"
		/>
	{:else}
		<TableFrame label="DNS providers" minWidth="30rem">
			<thead>
				<tr>
					<th class="w-[44%]" scope="col">Name</th>
					<th class="w-[34%]" scope="col">Provider</th>
					<th class="w-[22%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each data.connections as connection (connection.id)}
					{const href = $derived(
						resolve("/(protected)/dns/providers/[connectionId]", {
							connectionId: connection.id,
						}),
					)}
					<tr data-row>
						<th scope="row"><TableName {href} name={connection.name} /></th>
						<td>{connection.providerName}</td>
						<td>
							<div class="relative z-10 flex items-center justify-end gap-2">
								<form
									action="?/testConnection"
									method="POST"
									{@attach enhanced(
										enhanceToast({
											error: "The provider refused the credentials.",
											loading: "Testing the connection",
											success: (result) =>
												result &&
												"tested" in result &&
												typeof result.tested === "string"
													? result.tested
													: "Connected.",
										}),
									)}
								>
									<input
										name="connectionId"
										type="hidden"
										value={connection.id}
									/>
									<Button type="submit" variant="outline">Test</Button>
								</form>
								<RowMenu class="ml-0" label="Actions for {connection.name}">
									<DropdownMenu.Item>
										{#snippet child({ props })}
											<a {...props} {href}><Pencil class="size-4" />Edit</a>
										{/snippet}
									</DropdownMenu.Item>
									<DropdownMenu.Item
										onSelect={() => deleteDialog?.ask(connection)}
										variant="destructive"
									>
										<Trash2 class="size-4" />Remove
									</DropdownMenu.Item>
								</RowMenu>
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</div>

<DeleteDialog
	bind:this={deleteDialog}
	action="?/deleteConnection"
	confirmLabel="Remove"
	description={(name) =>
		`Homerun stops managing the records of ${name}'s domains. Nothing is deleted at the provider.`}
	error="Couldn't remove the provider."
	field="connectionId"
	loading="Removing the provider"
	success="Provider removed."
	title="Remove this provider?"
/>
