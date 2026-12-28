<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { untrack } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import OauthAppFields, {
		type OauthAppFieldValues,
	} from "#lib/components/oauth/app-fields.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let submitting = $state(false);
	let confirmingDelete = $state(false);
	let deleteForm = $state<HTMLFormElement | undefined>();

	const values = $state<OauthAppFieldValues>(
		untrack(() => ({
			confidential: data.app.confidential,
			enableEndSession: data.app.enableEndSession,
			name: data.app.name,
			requirePkce: data.app.requirePkce,
			skipConsent: data.app.skipConsent,
			tokenAuthMethod: data.app.tokenAuthMethod,
		})),
	);
</script>

<SettingsForm
	id="idp-app-settings"
	action="?/update"
	disabled={submitting}
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't save the app.",
			loading: "Saving the app",
			onSettled: () => {
				submitting = false;
			},
			onStart: () => {
				submitting = true;
			},
			success: "App saved.",
		}),
	)}
>
	{#if form && "error" in form && form.error}<Alert>{form.error}</Alert>{/if}
	<input
		name="clientType"
		type="hidden"
		value={data.app.confidential ? "confidential" : "public"}
	/>
	<OauthAppFields typeLocked {values} />
</SettingsForm>

<PageSection title="Danger zone">
	<div class="border-border border-y">
		<SettingRow
			hint="Everyone signed in to it through Homerun loses access"
			label="Delete this app"
		>
			<Button
				onclick={() => {
					confirmingDelete = true;
				}}
				variant="destructive">Delete app</Button
			>
		</SettingRow>
		<form
			action="?/delete"
			bind:this={deleteForm}
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't delete the app.",
					loading: "Deleting the app",
					success: "App deleted.",
				}),
			)}
		></form>
	</div>
</PageSection>

<ConfirmDialog
	confirmLabel="Delete app"
	confirmPhrase={data.app.name}
	description="Everyone signed in to it through Homerun loses access, and it can't start new sign-ins."
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete {data.app.name}?"
	bind:open={confirmingDelete}
/>
