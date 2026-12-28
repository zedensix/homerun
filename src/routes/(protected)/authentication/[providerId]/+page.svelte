<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount, untrack } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import OauthProviderFields, {
		type ProviderFieldValues,
	} from "#lib/components/oauth/provider-fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import State from "#lib/components/status/state.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let submitting = $state(false);
	let confirmingDelete = $state(false);
	let deleteForm = $state<HTMLFormElement | undefined>();

	const values = $state<ProviderFieldValues>(
		untrack(() => ({
			clientId: data.provider.clientId,
			discoveryUrl: data.provider.discoveryUrl,
			enabled: data.provider.enabled,
			hasSecret: data.provider.hasSecret,
			label: data.provider.label,
			name: data.provider.name,
			pkce: data.provider.pkce,
			scopes: data.provider.scopes,
			signOutOfProvider: data.provider.signOutOfProvider,
			templateHint: "",
			tokenAuthMethod: data.provider.tokenAuthMethod,
		})),
	);

	onMount(() => title.set(data.provider.label));
</script>

<div class="page">
	<PageHeader title={data.provider.label}>
		{#snippet aside()}
			<State
				label={data.provider.enabled ? "On" : "Off"}
				tone={data.provider.enabled ? "ok" : "off"}
			/>
		{/snippet}
	</PageHeader>

	<SettingsForm
		id="provider-settings"
		action="?/update"
		disabled={submitting}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the provider.",
				loading: "Saving the provider",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Provider saved.",
			}),
		)}
	>
		{#if form?.error}<Alert>{form.error}</Alert>{/if}
		<OauthProviderFields callbackBase={data.callbackBase} nameLocked {values} />
	</SettingsForm>

	{#if data.usedBy.length > 0}
		<PageSection
			description="Protected apps that let people in with it."
			title="Used by"
		>
			<ul class="border-border divide-border divide-y border-y">
				{#each data.usedBy as svc (svc.id)}
					<li class="py-3">
						<a
							class="text-text font-semibold hover:underline"
							href={resolve("/(protected)/services/[serviceId]/security", {
								serviceId: svc.id,
							})}>{svc.name}</a
						>
					</li>
				{/each}
			</ul>
		</PageSection>
	{/if}

	<PageSection title="Danger zone">
		<div class="border-border border-y">
			<SettingRow
				hint="Signs nobody out, but the sign-in page and every app that accepted it stop offering it"
				label="Remove this provider"
			>
				<Button
					onclick={() => {
						confirmingDelete = true;
					}}
					variant="destructive">Remove provider</Button
				>
			</SettingRow>
			<form action="?/delete" bind:this={deleteForm} method="POST"></form>
		</div>
	</PageSection>
</div>

<ConfirmDialog
	bind:open={confirmingDelete}
	confirmLabel="Remove provider"
	confirmPhrase={data.provider.name}
	description={data.usedBy.length > 0
		? `${data.usedBy.length} app${data.usedBy.length === 1 ? "" : "s"} currently accept this provider and will lose it as a sign-in option.`
		: "It stops being offered on the sign-in page immediately."}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Remove {data.provider.label}?"
/>
