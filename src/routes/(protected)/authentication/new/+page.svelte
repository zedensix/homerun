<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Button } from "@zedensix/ui/button";
	import { onMount, untrack } from "svelte";

	import { OAUTH_PRESETS, type OauthPreset } from "#lib/auth/providers.js";
	import Alert from "#lib/components/alert.svelte";
	import OauthProviderFields, {
		type ProviderFieldValues,
	} from "#lib/components/oauth/provider-fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let submitting = $state(false);
	const values = $state<ProviderFieldValues>({
		clientId: "",
		discoveryUrl: "",
		enabled: true,
		hasSecret: false,
		label: "",
		name: "",
		pkce: true,
		scopes: "openid, profile, email",
		signOutOfProvider: false,
		templateHint: "",
		tokenAuthMethod: "auto",
	});

	onMount(() => title.set("Add a provider"));

	function applyPreset(preset: OauthPreset) {
		values.name = preset.id;
		values.label = preset.label;
		values.discoveryUrl = preset.template;
		values.scopes = preset.scopes.join(", ");
		values.pkce = preset.pkce;
		values.templateHint = preset.templateHint;
	}

	untrack(() => {
		const asked = page.url.searchParams.get("preset");
		const preset = OAUTH_PRESETS.find(({ id }) => id === asked);
		if (preset) {
			applyPreset(preset);
		}
	});
</script>

<div class="page">
	<PageHeader
		description="Any OpenID Connect provider. Register Homerun on its side first, then paste the client id and secret here."
		title="Add a provider"
	/>

	<div class="flex flex-col gap-2">
		<span class="text-text font-semibold">Start from a preset</span>
		<div class="flex flex-wrap gap-2">
			{#each OAUTH_PRESETS as preset (preset.id)}
				<Button
					class={values.name === preset.id ? "bg-surface-2" : ""}
					onclick={() => applyPreset(preset)}
					size="sm"
					type="button"
					variant="outline">{preset.label}</Button
				>
			{/each}
		</div>
	</div>

	<SettingsForm
		id="new-provider"
		action="?/create"
		disabled={submitting}
		submitLabel="Add provider"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't add the provider.",
				loading: "Adding the provider",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Provider added.",
			}),
		)}
	>
		{#if form?.error}<Alert>{form.error}</Alert>{/if}
		<OauthProviderFields callbackBase={data.callbackBase} {values} />
		{#snippet actions()}
			<Button href={resolve("authentication")} variant="ghost">Cancel</Button>
		{/snippet}
	</SettingsForm>
</div>
