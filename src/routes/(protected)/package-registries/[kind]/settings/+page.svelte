<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import Field from "#lib/components/delivery/field.svelte";
	import SwitchRow from "#lib/components/delivery/switch-row.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { PACKAGE_REGISTRY_INFO } from "#lib/registry/package-registries.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";

	const { data } = $props();

	const info = $derived(PACKAGE_REGISTRY_INFO[data.kind]);

	let enabled = $state(false);
	$effect(() => {
		enabled = data.status.enabled;
	});
	let publicHost = $state("");
	$effect(() => {
		publicHost = data.status.publicHost ?? "";
	});
	let saving = $state(false);
</script>

<PageSection
	description="Turning it off keeps its packages, so turning it back on picks up where it left off."
	title="{info.label} registry"
>
	<form
		id="package-registry-settings"
		class="flex flex-col gap-6"
		action="?/save"
		method="POST"
		{@attach enhanced(
			queuedJobToast({
				error: `Couldn't change the ${info.label} registry.`,
				loading: "Queueing the change",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: `The ${info.label} registry is being reconfigured in the background.`,
			}),
		)}
	>
		<SwitchRow
			class="border-y py-5"
			hint="Every request needs a token."
			id="packageRegistryEnabled"
			label="Run the {info.label} registry"
			name="enabled"
			bind:checked={enabled}
		/>
		<Field
			class="sm:max-w-100"
			for="publicHost"
			hint="So machines outside the Homerun network reach it. The DNS record is made for you when a DNS provider is connected."
			label="Public hostname"
			optional
		>
			<Input
				id="publicHost"
				autocomplete="off"
				bind:value={publicHost}
				name="publicHost"
				placeholder={data.suggestedHost || `${info.hostPrefix}.example.com`}
			/>
		</Field>
	</form>
	<div>
		<SaveButton
			form="package-registry-settings"
			label="Save changes"
			pending={saving}
		/>
	</div>
</PageSection>
