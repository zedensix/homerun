<script lang="ts">
	import { resolve } from "$app/paths";
	import { Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import WorkstationFields from "#lib/components/workstation/fields.svelte";
	import WorkstationPresetHead from "#lib/components/workstation/preset-head.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();
	const preset = $derived(data.preset);

	onMount(() => title.set(preset.name));

	let saving = $state(false);
	let deleting = $state(false);
	let deleteDialogOpen = $state(false);
	let deleteForm = $state<HTMLFormElement | null>(null);
</script>

<div class="page">
	<PageHeader
		description="Workstations created from this preset keep their own settings."
		title={preset.name}
	>
		{#snippet actions()}
			<Button
				href={`${resolve("workstations/new")}?preset=${encodeURIComponent(preset.id)}`}
			>
				<Plus class="size-4" />New workstation from it
			</Button>
		{/snippet}
	</PageHeader>

	{#if form?.error}<Alert>{form.error}</Alert>{/if}

	<SettingsForm
		split
		id="preset-settings"
		action="?/save"
		disabled={saving}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the preset.",
				loading: "Saving the preset",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: "Preset saved.",
			}),
		)}
	>
		<div class="flex flex-col gap-7">
			{#key preset.id}
				<WorkstationFields
					hosts={data.hosts}
					providers={data.gitProviders}
					values={preset}
					wall={data.wall}
				>
					<WorkstationPresetHead
						description={preset.description}
						name={preset.name}
					/>
				</WorkstationFields>
			{/key}
		</div>
	</SettingsForm>

	<PageSection
		class="mt-3 gap-5"
		description="Workstations created from it are untouched."
		title="Danger zone"
	>
		<form
			action="?/delete"
			method="POST"
			bind:this={deleteForm}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't delete the preset.",
					loading: "Deleting the preset",
					onSettled: () => {
						deleting = false;
					},
					onStart: () => {
						deleting = true;
					},
					success: "Preset deleted.",
				}),
			)}
		>
			<Button
				disabled={deleting}
				onclick={() => {
					deleteDialogOpen = true;
				}}
				type="button"
				variant="destructive"><Trash2 class="size-4" />Delete preset</Button
			>
		</form>
	</PageSection>
</div>

<ConfirmDialog
	confirmLabel="Delete preset"
	description="The preset goes. Workstations created from it are untouched."
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete {preset.name}?"
	bind:open={deleteDialogOpen}
/>
