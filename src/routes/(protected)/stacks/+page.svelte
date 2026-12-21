<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import {
		ExternalLink,
		FolderInput,
		FolderKanban,
		FolderOpen,
		Plus,
		Server,
		Settings as SettingsIcon,
		Trash2,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as ContextMenu from "@zedensix/ui/context-menu";
	import { onMount, type Snippet, tick } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityList, {
		type EntityRow,
	} from "#lib/components/entity/list.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import StackMoveDialog from "#lib/components/stack/move-dialog.svelte";
	import TemplateIcon from "#lib/components/template-icon.svelte";
	import ViewModeToggle from "#lib/components/view-mode-toggle.svelte";
	import { STACK_SORTS } from "#lib/list/sorts.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import { ViewMode } from "#lib/view/mode.svelte.js";

	const { data } = $props();

	type Stack = (typeof data.stacks)[number];

	onMount(() => title.set("Stacks"));

	const view = new ViewMode("stacks", "card");

	function serviceLabel(count: number): string {
		return count === 1 ? "service" : "services";
	}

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

<div class="p-5 md:p-6">
	<div class="mb-8 flex flex-wrap items-center justify-between gap-4">
		<div>
			<h1 class="text-text text-lg font-semibold tracking-tight max-md:hidden">
				Stacks
			</h1>
			<p class="text-text-muted mt-1 text-sm">
				Group related services together.
			</p>
		</div>

		<Button href={resolve("stacks/new")} size="sm"
			><Plus class="size-4" />New Stack</Button
		>
	</div>

	{#if data.total === 0 && !data.filtered}
		<EmptyState
			icon={FolderKanban}
			subtitle="Create one to group related services together."
			title="No stacks yet"
			><Button href={resolve("stacks/new")}
				><Plus class="size-4" />New Stack</Button
			></EmptyState
		>
	{:else}
		<EntityToolbar sorts={STACK_SORTS} placeholder="Search stacks by name…">
			{#snippet trailing()}
				<ViewModeToggle {view} />
			{/snippet}
		</EntityToolbar>

		{#if data.stacks.length === 0}
			<div
				class="border-border/70 rounded-md border border-dashed py-16 text-center"
			>
				<p class="text-text-muted text-sm">No stacks match your search.</p>
			</div>
		{:else}
			{#snippet wrapper(item: EntityRow, body: Snippet)}
				{const stack = $derived(data.stacks.find((p) => p.id === item.id))}
				<ContextMenu.Root>
					<ContextMenu.Trigger class="block h-full">
						{@render body()}
					</ContextMenu.Trigger>
					<ContextMenu.Content class="w-56">
						<ContextMenu.Item onSelect={() => goto(stackHref(item.id))}>
							<FolderOpen class="size-4" />
							Open
						</ContextMenu.Item>
						<ContextMenu.Item
							onSelect={() => window.open(stackHref(item.id), "_blank")}
						>
							<ExternalLink class="size-4" />
							Open in new tab
						</ContextMenu.Item>
						<ContextMenu.Item onSelect={() => askMove(item.id)}>
							<FolderInput class="size-4" />
							Move into…
						</ContextMenu.Item>
						<ContextMenu.Item onSelect={() => goto(settingsHref(item.id))}>
							<SettingsIcon class="size-4" />
							Settings
						</ContextMenu.Item>
						{#if stack}
							<ContextMenu.Separator />
							<ContextMenu.Item
								onSelect={() => askDelete(stack)}
								variant="destructive"
							>
								<Trash2 class="size-4" />
								Delete
							</ContextMenu.Item>
						{/if}
					</ContextMenu.Content>
				</ContextMenu.Root>
			{/snippet}

			{#snippet media(item: { id: string })}
				<TemplateIcon
					class="size-8 rounded-lg"
					fallback={FolderKanban}
					icon={data.stacks.find((p) => p.id === item.id)?.icon ?? null}
				/>
			{/snippet}

			{#snippet meta(item: { id: string })}
				{const stack = $derived(data.stacks.find((p) => p.id === item.id))}
				{#if stack}
					<span
						class="text-text-subtle flex shrink-0 items-center gap-1.5 text-xs"
					>
						<Server class="size-3.5" />
						{stack.serviceCount}
						{serviceLabel(stack.serviceCount)}
						{#if stack.substackCount > 0}
							· {stack.substackCount}
							{stack.substackCount === 1 ? "substack" : "substacks"}
						{/if}
					</span>
				{/if}
			{/snippet}

			<EntityList
				items={data.stacks.map((stack) => ({
					description: stack.description,
					href: stackHref(stack.id),
					id: stack.id,
					title: stack.path,
				}))}
				{media}
				{meta}
				{view}
				{wrapper}
			/>

			<Pagination
				label="stacks"
				page={data.page}
				perPage={data.perPage}
				total={data.total}
			/>
		{/if}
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
