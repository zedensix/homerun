<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import Alert from "#lib/components/alert.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { form } = $props();

	let submitting = $state(false);
</script>

<div class="page">
	<PageHeader
		description="Bans an address through CrowdSec, for its bouncers to drop."
		title="New decision"
	/>

	{#if form?.error}<Alert>{form.error}</Alert>{/if}

	<SettingsForm
		id="new-decision"
		action="?/create"
		disabled={submitting}
		submitLabel="Add decision"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't add that decision.",
				loading: "Adding the decision",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Decision added.",
			}),
		)}
	>
		<Fields>
			<Field for="ip" label="IP address">
				<Input id="ip" name="ip" placeholder="203.0.113.9" required />
			</Field>
			<Field
				for="durationHours"
				hint="0 bans for ten years."
				label="Ban for (hours)"
			>
				<Input
					id="durationHours"
					max="8760"
					min="0"
					name="durationHours"
					required
					type="number"
					value="24"
				/>
			</Field>
			<Field for="reason" label="Reason">
				<Input id="reason" name="reason" placeholder="manual ban" />
			</Field>
		</Fields>
	</SettingsForm>
</div>
