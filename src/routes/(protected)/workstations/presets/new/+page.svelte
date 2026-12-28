<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import WorkstationFields from "#lib/components/workstation/fields.svelte";
	import WorkstationPresetHead from "#lib/components/workstation/preset-head.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import { DEFAULT_WORKSTATION_FIELDS } from "#lib/workstation/index.js";

	const { data, form } = $props();

	onMount(() => title.set("New preset"));

	let submitting = $state(false);
</script>

<div class="page">
	<PageHeader
		description="Settings a new workstation can start from. Nothing runs yet."
		title="New preset"
	/>

	{#if form?.error}<Alert>{form.error}</Alert>{/if}

	<SettingsForm
		split
		id="new-preset"
		action="?/create"
		disabled={submitting}
		submitLabel="Create preset"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't create that preset.",
				loading: "Creating the preset",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Preset created.",
			}),
		)}
	>
		<div class="flex flex-col gap-7">
			<WorkstationFields
				hosts={data.hosts}
				providers={data.gitProviders}
				values={DEFAULT_WORKSTATION_FIELDS}
				wall={data.wall}
			>
				<WorkstationPresetHead description={null} name="" />
			</WorkstationFields>
		</div>
		{#snippet actions()}
			<Button href={resolve("workstations/presets")} variant="outline"
				>Cancel</Button
			>
		{/snippet}
	</SettingsForm>
</div>
