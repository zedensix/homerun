<script lang="ts">
	import { resolve } from "$app/paths";
	import { Cable, Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityList from "#lib/components/entity/list.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import { ViewMode } from "#lib/view/mode.svelte.js";

	const { data } = $props();

	onMount(() => title.set("Sites"));

	const view = new ViewMode("sites");

	const rows = $derived(
		data.sites.map((site) => ({
			id: site.id,
			name: site.name,
			online: site.online,
			subtitle: [
				`Newt id ${site.id}`,
				site.redirects === 1 ? "1 redirect" : `${site.redirects} redirects`,
				site.lastSeenAt
					? `seen ${new Date(site.lastSeenAt).toLocaleString()}`
					: "never connected",
			].join(" · "),
			title: site.name,
		})),
	);
	type SiteRow = (typeof rows)[number];

	let deleteDialogOpen = $state(false);
	let pendingDeleteName = $state("");
	let pendingDeleteForm: HTMLFormElement | null = null;

	function requestDelete(e: MouseEvent, name: string) {
		pendingDeleteForm = (e.currentTarget as HTMLElement).closest("form");
		pendingDeleteName = name;
		deleteDialogOpen = true;
	}
</script>

{#snippet media(_item: SiteRow)}
	<div
		class="bg-accent/10 text-accent flex size-10 shrink-0 items-center justify-center rounded-md"
	>
		<Cable class="size-5" />
	</div>
{/snippet}

{#snippet badge(item: SiteRow)}
	<span
		class={[
			"shrink-0 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold",
			item.online
				? "bg-emerald-500/10 text-emerald-500"
				: "bg-surface-2 text-text-subtle",
		]}
	>
		{item.online ? "Connected" : "Offline"}
	</span>
{/snippet}

{#snippet actions(item: SiteRow)}
	<form
		action="?/delete"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't delete the site.",
				loading: "Deleting the site",
				success: "Site deleted.",
			}),
		)}
	>
		<input name="siteId" type="hidden" value={item.id} />
		<Button
			class="text-red-500 hover:bg-red-500/10 hover:text-red-500"
			onclick={(e) => requestDelete(e, item.name)}
			size="icon-sm"
			title="Delete"
			type="button"
			variant="ghost"
		>
			<Trash2 class="size-4" />
		</Button>
	</form>
{/snippet}

<div class="p-5 md:p-6">
	<div
		class="mb-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between"
	>
		<div>
			<h1 class="text-text text-lg font-semibold tracking-tight max-md:hidden">
				Sites
			</h1>
			<p class="text-text-muted mt-1 text-sm">
				Other networks connected to Homerun with Newt, so a proxied redirect can
				publish an address on them.
			</p>
		</div>

		<Button href={resolve("sites/new")}><Plus class="size-4" />Add Site</Button>
	</div>

	{#if data.sites.length === 0}
		<EmptyState
			icon={Cable}
			subtitle="Add one to reach a server on another network, like a home lab elsewhere."
			title="No sites yet"
			><Button href={resolve("sites/new")}
				><Plus class="size-4" />Add your first site</Button
			></EmptyState
		>
	{:else}
		<EntityList {actions} {badge} items={rows} {media} {view} />
	{/if}
</div>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Delete"
	description={`Delete the site "${pendingDeleteName}"? Its Newt is disconnected, and the redirects proxied through it are deleted.`}
	onConfirm={() => pendingDeleteForm?.requestSubmit()}
	title="Delete site"
/>
