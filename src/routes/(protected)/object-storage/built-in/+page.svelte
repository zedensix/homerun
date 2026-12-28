<script lang="ts">
	import CheckBox from "#lib/components/check-box.svelte";
	import Details from "#lib/components/data/details.svelte";
	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import State from "#lib/components/status/state.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatBytes } from "#lib/ui/formatting.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";

	const { data } = $props();

	let publicHost = $derived(data.status.publicHost ?? "");
	let enabled = $derived(data.status.enabled);
	let toggling = $state(false);
	let publishing = $state(false);
</script>

<PageSection
	description="An S3 store (Garage) that runs on this server and keeps its files in Docker volumes."
	title="Built-in store"
>
	{#snippet action()}
		{#if data.status.enabled}
			<State
				label={data.status.running ? "Running" : "Not running"}
				tone={data.status.running ? "ok" : "bad"}
			/>
		{:else}
			<State label="Off" tone="off" />
		{/if}
	{/snippet}
	<form
		id="garage-enabled"
		class="border-border border-t"
		action="?/setEnabled"
		method="POST"
		{@attach enhanced(
			queuedJobToast({
				error: "Couldn't change the built-in store.",
				loading: "Queueing the change",
				onSettled: () => {
					toggling = false;
				},
				onStart: () => {
					toggling = true;
				},
				success: "The built-in store is being reconfigured in the background.",
			}),
		)}
	>
		<CheckBox
			helperText="Turning it off keeps its buckets and files."
			id="garageEnabled"
			label="Run the built-in object store"
			name="enabled"
			bind:checked={enabled}
		/>
	</form>
	{#if data.status.enabled}
		<Details
			items={[
				{
					label: "Stored",
					value:
						data.status.usageBytes === null
							? "Unknown"
							: formatBytes(data.status.usageBytes),
				},
				{
					label: "Address on Homerun's network",
					mono: true,
					value: "http://homerun-garage:3900",
				},
			]}
		/>
	{/if}
	<div>
		<SaveButton
			disabled={enabled === data.status.enabled}
			form="garage-enabled"
			pending={toggling}
		/>
	</div>
</PageSection>

<PageSection
	description="Gives the store an address other machines can use. Leave empty to keep it internal."
	title="Public address"
>
	<form
		id="garage-public-host"
		action="?/setPublicHost"
		method="POST"
		{@attach enhanced(
			queuedJobToast({
				error: "Couldn't publish the store.",
				loading: "Queueing the change",
				onSettled: () => {
					publishing = false;
				},
				onStart: () => {
					publishing = true;
				},
				success: "The store's route is being reconfigured in the background.",
			}),
		)}
	>
		<div class="sm:w-1/2">
			<label class={labelClass} for="garagePublicHost">Hostname</label>
			<input
				id="garagePublicHost"
				class={inputClass}
				autocomplete="off"
				disabled={!data.status.enabled}
				name="publicHost"
				placeholder={data.suggestedHost || "s3.example.com"}
				bind:value={publicHost}
			/>
		</div>
	</form>
	<div>
		<SaveButton
			disabled={!data.status.enabled}
			form="garage-public-host"
			pending={publishing}
		/>
	</div>
</PageSection>
