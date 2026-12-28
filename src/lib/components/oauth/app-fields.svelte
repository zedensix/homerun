<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsChoice from "#lib/components/settings/choice.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";

	export interface OauthAppFieldValues {
		confidential: boolean;
		enableEndSession: boolean;
		name: string;
		requirePkce: boolean;
		skipConsent: boolean;
		tokenAuthMethod: string;
	}

	interface Props {
		typeLocked?: boolean;
		values: OauthAppFieldValues;
	}

	const { typeLocked = false, values }: Props = $props();

	const TYPES = [
		{
			hint: "Runs on a server and can keep a secret: Grafana, Gitea, Immich and most self-hosted apps",
			label: "Confidential",
			value: "confidential",
		},
		{
			hint: "Runs in a browser or on a phone. Gets no secret and always uses PKCE",
			label: "Public",
			value: "public",
		},
	];

	const SECRET_METHODS = [
		{
			hint: "What most OIDC libraries do",
			label: "HTTP Basic (client_secret_basic)",
			value: "client_secret_basic",
		},
		{
			hint: "When the app's logs say it can't use client_secret_basic",
			label: "Request body (client_secret_post)",
			value: "client_secret_post",
		},
	];
</script>

<SettingsField for="name" hint="Shown on the consent screen" label="Name">
	<Input
		id="name"
		name="name"
		placeholder="Grafana"
		required
		bind:value={values.name}
	/>
</SettingsField>

{#if !typeLocked}
	<PageSection title="Client type">
		<SettingsChoice
			label="Client type"
			name="clientType"
			options={TYPES}
			bind:value={
				() => (values.confidential ? "confidential" : "public"),
				(type) => {
					values.confidential = type === "confidential";
				}
			}
		/>
	</PageSection>
{/if}

{#if values.confidential}
	<PageSection title="How the app sends its secret">
		<SettingsChoice
			label="How the app sends its secret"
			name="tokenAuthMethod"
			options={SECRET_METHODS}
			bind:value={values.tokenAuthMethod}
		/>
	</PageSection>
{/if}

<SettingsToggles>
	{#if values.confidential}
		<SettingsToggle
			hint="Refuses sign-ins without a challenge. Many self-hosted apps don't send one"
			id="requirePkce"
			label="Require PKCE"
			name="requirePkce"
			bind:checked={values.requirePkce}
		/>
	{/if}
	<SettingsToggle
		hint="People aren't asked to share their name and email with it"
		id="skipConsent"
		label="Skip the consent screen"
		name="skipConsent"
		bind:checked={values.skipConsent}
	/>
	<SettingsToggle
		hint="Signing out of the app signs people out of Homerun too"
		id="enableEndSession"
		label="Allow single sign-out"
		name="enableEndSession"
		bind:checked={values.enableEndSession}
	/>
</SettingsToggles>
