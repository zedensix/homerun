<script lang="ts">
	import { ExternalLink, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount, untrack } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import CopyBox from "#lib/components/copy/box.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import HistoryTable from "#lib/components/status/history-table.svelte";
	import StatusPageFields from "#lib/components/status/page-fields.svelte";
	import State from "#lib/components/status/state.svelte";
	import { publicAddress } from "#lib/status/address.js";
	import type { StatusPagePick } from "#lib/status/page-members.js";
	import { title } from "#lib/store/title.js";
	import type { StatusPageScope } from "#lib/types.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { Streamed } from "#lib/ui/streamed.svelte.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	const page = $derived(data.statusPage);

	onMount(() => title.set(`${data.statusPage.name} · Status pages`));

	let name = $state(untrack(() => data.statusPage.name));
	let slug = $state(untrack(() => data.statusPage.slug));
	let description = $state(untrack(() => data.statusPage.description ?? ""));
	let domains = $state(untrack(() => data.statusPage.domains.join(", ")));
	let scope = $state<StatusPageScope>(untrack(() => data.statusPage.scope));
	let stackId = $state(untrack(() => data.statusPage.stackId ?? ""));
	let isPublic = $state(untrack(() => data.statusPage.isPublic));
	let picks = $state<StatusPagePick[]>(
		untrack(() => data.picks.map((pick) => ({ ...pick }))),
	);
	let saving = $state(false);

	let deleteDialogOpen = $state(false);
	let deleteForm: HTMLFormElement | null = null;

	const address = $derived(publicAddress(page, data.dashboardOrigin));

	const histories = new Streamed(
		() => `status-page-history:${data.statusPage.id}`,
		() => data.histories,
	);
</script>

<div class="page">
	<PageHeader description={page.description ?? undefined} title={page.name}>
		{#snippet aside()}
			<State
				label={page.isPublic ? "Public" : "Not published"}
				tone={page.isPublic ? "ok" : "off"}
			/>
		{/snippet}
		{#snippet actions()}
			{#if page.isPublic}
				<Button
					href={address.url}
					rel="noopener noreferrer"
					target="_blank"
					variant="outline"
				>
					<ExternalLink class="size-4" />
					Open the page
				</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if form?.error}<Alert>{form.error}</Alert>{/if}

	{#if page.isPublic}
		<CopyBox label="the public URL" value={address.url} />
	{/if}

	<PageSection class="gap-3" title="Services">
		<HistoryTable
			failed={histories.failed}
			histories={histories.current}
			label="Services on this page"
			services={data.tracked}
		/>
	</PageSection>

	<PageSection title="Settings">
		<SettingsForm
			id="status-page-settings"
			action="?/update"
			disabled={saving}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the status page.",
					loading: "Saving the status page",
					onSettled: () => {
						saving = false;
					},
					onStart: () => {
						saving = true;
					},
					success: "Status page saved.",
				}),
			)}
		>
			<StatusPageFields
				bind:name
				bind:slug
				bind:description
				bind:domains
				bind:scope
				bind:stackId
				bind:isPublic
				bind:picks
				errors={form?.errors}
				stacks={data.stacks}
				services={data.services}
			/>
		</SettingsForm>
	</PageSection>

	<PageSection
		description="Its public address stops working. The services stay as they are."
		title="Danger zone"
	>
		<form
			action="?/delete"
			bind:this={deleteForm}
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't delete the status page.",
					loading: "Deleting the status page",
					success: "Status page deleted.",
				}),
			)}
		>
			<Button
				onclick={() => {
					deleteDialogOpen = true;
				}}
				type="button"
				variant="destructive"
			>
				<Trash2 class="size-4" />
				Delete status page
			</Button>
		</form>
	</PageSection>
</div>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Delete"
	confirmPhrase={page.name}
	description="This removes the status page and its public URL. The services it tracks are untouched."
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete {page.name}?"
/>
