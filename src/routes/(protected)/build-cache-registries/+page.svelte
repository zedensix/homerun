<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Pencil, Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import ConfirmForm from "#lib/components/delivery/confirm-form.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Build cache"));

	const TOOLBAR_FROM = 9;

	let deleteRegistry = $state<ReturnType<typeof ConfirmForm>>();

	function registryHref(registryId: string): string {
		return resolve("/(protected)/build-cache-registries/[registryId]", {
			registryId,
		});
	}

	function usedBy(services: string[]): string {
		if (services.length === 0) {
			return "Nothing yet";
		}
		return services.length === 1 ? "1 service" : `${services.length} services`;
	}
</script>

<div class="page">
	<PageHeader
		description="Where builds keep their layers, so the next one only redoes what changed."
		title="Build cache"
	>
		{#snippet actions()}
			<Button href={resolve("build-cache-registries/new")}>
				<Plus class="size-4" />
				Add a registry
			</Button>
		{/snippet}
	</PageHeader>

	<div class="flex flex-col gap-5">
		{#if data.filtered || data.total >= TOOLBAR_FROM}
			<EntityToolbar placeholder="Filter registries" />
		{/if}
		{#if data.filtered && data.registries.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{:else}
			<TableFrame label="Build cache registries">
				<thead>
					<tr>
						<th class="w-[36%]" scope="col">Registry</th>
						<th class="w-[32%]" scope="col">Address</th>
						<th class="w-[24%]" scope="col">Used by</th>
						<th class="w-[8%]" scope="col"
							><span class="sr-only">Actions</span></th
						>
					</tr>
				</thead>
				<tbody>
					{#if !data.filtered}
						<tr data-row>
							<th scope="row">
								<TableName
									detail="No setup needed"
									href={resolve("registry")}
									name="Built-in registry"
								/>
							</th>
							<td>
								<span class="font-mono text-[0.8125rem] wrap-anywhere"
									>{data.builtin.address}</span
								>
							</td>
							<td title={data.builtin.services.join(", ")}>
								{usedBy(data.builtin.services)}
							</td>
							<td></td>
						</tr>
					{/if}
					{#each data.registries as registry (registry.id)}
						<tr data-row>
							<th scope="row">
								<TableName
									detail="Signed in as {registry.username}"
									href={registryHref(registry.id)}
									name={registry.name}
								/>
							</th>
							<td>
								<span class="font-mono text-[0.8125rem] wrap-anywhere"
									>{registry.registryUrl}</span
								>
							</td>
							<td title={registry.services.join(", ")}>
								{usedBy(registry.services)}
							</td>
							<td class="text-right!">
								<RowMenu label="Actions for {registry.name}">
									<DropdownMenu.Item
										onSelect={() => goto(registryHref(registry.id))}
									>
										<Pencil class="size-4" />
										Edit
									</DropdownMenu.Item>
									<DropdownMenu.Item
										onSelect={() =>
											deleteRegistry?.ask(registry.id, registry.name)}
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
				label="registries"
				page={data.page}
				perPage={data.perPage}
				total={data.total}
			/>
		{/if}
	</div>
</div>

<ConfirmForm
	bind:this={deleteRegistry}
	action="?/delete"
	confirmLabel="Delete"
	description={() => "Services using it go back to building without a cache."}
	error="Couldn't delete the registry."
	field="registryId"
	loading={(name) => `Deleting ${name}`}
	success="Registry deleted."
	title={(name) => `Delete ${name}?`}
/>
