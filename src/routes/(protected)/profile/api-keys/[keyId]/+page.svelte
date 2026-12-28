<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import type { Permissions } from "#lib/auth/permissions.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import KeyPermissions from "#lib/components/settings/key-permissions.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { SECRET_MASK } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	const name = $derived(data.apiKey.name ?? "API key");

	onMount(() => title.set(name));

	let all = $derived(data.apiKey.permissions === null);
	let permissions = $derived<Permissions>(data.apiKey.permissions ?? {});
	let saving = $state(false);
</script>

<div class="page">
	<PageHeader
		description="{data.apiKey.prefix ?? ''}{data.apiKey.start ??
			SECRET_MASK}… Changes apply from its next request."
		title={name}
	/>

	<SettingsForm
		id="api-key-settings"
		action="?/update"
		disabled={saving}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't update the key.",
				loading: "Saving the key",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: "Key saved.",
			}),
		)}
	>
		<SettingsField for="name" label="Name">
			<Input id="name" name="name" type="text" value={data.apiKey.name ?? ""} />
		</SettingsField>
		<KeyPermissions grantable={data.grantable} bind:all bind:permissions />
	</SettingsForm>
</div>
