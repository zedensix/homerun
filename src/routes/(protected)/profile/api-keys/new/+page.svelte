<script lang="ts">
	import { resolve } from "$app/paths";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import type { Permissions } from "#lib/auth/permissions.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import SettingsExpiryField from "#lib/components/settings/expiry-field.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import KeyPermissions from "#lib/components/settings/key-permissions.svelte";
	import SecretCreated from "#lib/components/settings/secret-created.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("New API key"));

	let all = $state(false);
	let permissions = $state<Permissions>({});
	let creating = $state(false);
</script>

<div class="page">
	<PageHeader title="New API key" />

	{#if form?.success && "key" in form && form.key}
		<SecretCreated
			backHref={resolve("/(protected)/profile/api-keys")}
			backLabel="Back to API keys"
			label="API key"
			value={form.key}
		/>
	{:else}
		<SettingsForm
			id="new-key"
			action="?/create"
			disabled={creating}
			submitLabel="Create"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't create the key.",
					loading: "Creating the key",
					onSettled: () => {
						creating = false;
					},
					onStart: () => {
						creating = true;
					},
					success: "Key created.",
				}),
			)}
		>
			<SettingsFields>
				<SettingsField for="name" label="Name">
					<Input id="name" name="name" placeholder="CI deploys" type="text" />
				</SettingsField>
				<SettingsExpiryField />
			</SettingsFields>
			<KeyPermissions grantable={data.grantable} bind:all bind:permissions />
		</SettingsForm>
	{/if}
</div>
