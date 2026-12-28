<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import {
		FolderInput,
		FolderKanban,
		Plus,
		Settings as SettingsIcon,
		Trash2,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount, tick } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Mark from "#lib/components/mark.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import StackMoveDialog from "#lib/components/stack/move-dialog.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	type Stack = (typeof data.stacks)[number];

	onMount(() => title.set("Stacks"));

	function stackHref(id: string): string {
		return resolve("/(protected)/stacks/[stackId]", { stackId: id });
	}

	function settingsHref(id: string): string {
		return resolve("/(protected)/stacks/[stackId]/settings", { stackId: id });
	}

	let deleteTarget = $state<Stack | null>(null);
	let deleteForm = $state<HTMLFormElement | null>(null);
	let deleteDialogOpen = $state(false);
	let forceDelete = $state(false);
	let forceDeleteDialogOpen = $state(false);
	let detachError = $state("");

	let moveOpen = $state(false);
	let moveTarget = $state<(typeof data.allStacks)[number] | null>(null);

	function askMove(id: string) {
		moveTarget = data.allStacks.find((s) => s.id === id) ?? null;
		moveOpen = moveTarget !== null;
	}

	function askDelete(stack: Stack) {
		deleteTarget = stack;
		deleteDialogOpen = true;
	}
</script>

<div class="page">
	<PageHeader
		description="Services in a stack reach each other by name."
		title="Stacks"
	>
		{#snippet actions()}
			<Button href={resolve("stacks/new")}
				><Plus class="size-4" />New stack</Button
			>
		{/snippet}
	</PageHeader>

	{#if data.total === 0 && !data.filtered}
		<EmptyState
			icon={FolderKanban}
			subtitle="Group services that belong together."
			title="No stacks yet"
		>
			<Button href={resolve("stacks/new")}
				><Plus class="size-4" />New stack</Button
			>
		</EmptyState>
	{:else}
		<div class="flex flex-col gap-5">
			{#if data.filtered || data.total > 8}
				<EntityToolbar placeholder="Filter stacks" />
			{/if}

			{#if data.stacks.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<TableFrame label="Stacks" minWidth="37.5rem">
					<thead>
						<tr>
							<th class="w-[54%]" scope="col">Stack</th>
							<th class="w-[20%]" scope="col">Services</th>
							<th class="w-[20%]" scope="col">Stacks inside</th>
							<th class="w-[6%]" scope="col"
								><span class="sr-only">Actions</span></th
							>
						</tr>
					</thead>
					<tbody>
						{#each data.stacks as stack (stack.id)}
							<tr data-row>
								<th scope="row">
									<TableName
										detail={stack.description}
										href={stackHref(stack.id)}
										name={stack.path}
									>
										{#snippet mark()}
											<Mark
												glyph={FolderKanban}
												icon={stack.icon}
												name={stack.name}
											/>
										{/snippet}
									</TableName>
								</th>
								<td>{stack.serviceCount}</td>
								<td>{stack.substackCount || ""}</td>
								<td class="text-right!">
									<RowMenu label="Actions for {stack.name}">
										<DropdownMenu.Item onSelect={() => askMove(stack.id)}>
											<FolderInput class="size-4" />
											Move into…
										</DropdownMenu.Item>
										<DropdownMenu.Item
											onSelect={() => goto(settingsHref(stack.id))}
										>
											<SettingsIcon class="size-4" />
											Settings
										</DropdownMenu.Item>
										<DropdownMenu.Separator />
										<DropdownMenu.Item
											onSelect={() => askDelete(stack)}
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
					label="stacks"
					page={data.page}
					perPage={data.perPage}
					total={data.total}
				/>
			{/if}
		</div>
	{/if}
</div>

<StackMoveDialog
	stack={moveTarget}
	stacks={data.allStacks}
	bind:open={moveOpen}
/>

<form
	action={deleteTarget ? `${settingsHref(deleteTarget.id)}?/delete` : undefined}
	class="hidden"
	method="POST"
	bind:this={deleteForm}
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't delete the stack.",
			loading: "Deleting the stack",
			onFailure: (result) => {
				if (result?.detachFailed && !forceDelete) {
					detachError = String(result.error ?? "");
					forceDeleteDialogOpen = true;
				}
				forceDelete = false;
			},
			success: "Stack deleted.",
		}),
	)}
>
	<input name="force" type="hidden" value={forceDelete ? "true" : "false"} />
</form>

<ConfirmDialog
	confirmLabel="Delete stack"
	description="Every service in this stack and its container is removed. This can't be undone."
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete {deleteTarget?.name ?? 'stack'}?"
	bind:open={deleteDialogOpen}
/>

<ConfirmDialog
	confirmLabel="Delete anyway"
	description={`${detachError} Deleting anyway removes Homerun's records for this stack : any workload still on the host has to be removed by hand.`}
	onConfirm={async () => {
		forceDelete = true;
		await tick();
		deleteForm?.requestSubmit();
	}}
	title="Delete the stack anyway?"
	bind:open={forceDeleteDialogOpen}
/>
