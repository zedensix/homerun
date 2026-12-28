<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";

	import CommandStrip from "#lib/components/command-strip.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";

	export interface ProviderFieldValues {
		clientId: string;
		discoveryUrl: string;
		enabled: boolean;
		hasSecret: boolean;
		label: string;
		name: string;
		pkce: boolean;
		scopes: string;
		signOutOfProvider: boolean;
		templateHint: string;
		tokenAuthMethod: string;
	}

	interface Props {
		callbackBase: string | null;
		nameLocked?: boolean;
		values: ProviderFieldValues;
	}

	const TOKEN_AUTH_LABELS: Record<string, string> = {
		auto: "Automatic (follow the provider)",
		basic: "HTTP Basic header (basic)",
		post: "Client secret in body (post)",
	};

	const { callbackBase, nameLocked = false, values }: Props = $props();
</script>

{#if callbackBase && values.name}
	<CommandStrip
		label="Redirect URI"
		value="{callbackBase}/api/v1/auth/callback/{values.name}"
	/>
{/if}
<SettingsFields>
	<SettingsField for="label" hint={'"Continue with …"'} label="Name">
		<Input
			id="label"
			name="label"
			placeholder="Pocket ID"
			type="text"
			bind:value={values.label}
		/>
	</SettingsField>
	<SettingsField
		for="name"
		hint={nameLocked
			? "Fixed: it's in the redirect URI"
			: "Lowercase letters, digits and hyphens. It's part of the redirect URI and can't change later"}
		label="Provider id"
	>
		<Input
			id="name"
			name="name"
			placeholder="pocket-id"
			readonly={nameLocked}
			type="text"
			bind:value={values.name}
		/>
	</SettingsField>
</SettingsFields>
<SettingsFields>
	<SettingsField for="clientId" label="Client id">
		<Input
			id="clientId"
			name="clientId"
			type="text"
			bind:value={values.clientId}
		/>
	</SettingsField>
	<SettingsField for="clientSecret" label="Client secret">
		<Input
			id="clientSecret"
			name="clientSecret"
			placeholder={values.hasSecret ? "Leave blank to keep current" : ""}
			type="password"
		/>
	</SettingsField>
</SettingsFields>
<SettingsField
	for="discoveryUrl"
	hint={values.templateHint || undefined}
	label="Discovery URL"
>
	<Input
		id="discoveryUrl"
		name="discoveryUrl"
		placeholder="https://provider.example.com/.well-known/openid-configuration"
		type="text"
		bind:value={values.discoveryUrl}
	/>
</SettingsField>
<SettingsFields>
	<SettingsField
		for="scopes"
		hint="Comma-separated. Add the one that carries groups, often groups, to restrict an app by group"
		label="Scopes"
	>
		<Input
			id="scopes"
			name="scopes"
			placeholder="openid, profile, email"
			type="text"
			bind:value={values.scopes}
		/>
	</SettingsField>
	<SettingsField
		for="tokenAuthMethod"
		hint="Change it only if sign-in fails with invalid_client while the credentials are right"
		label="Client authentication"
	>
		<Select.Root
			name="tokenAuthMethod"
			type="single"
			bind:value={values.tokenAuthMethod}
		>
			<Select.Trigger class="w-full" id="tokenAuthMethod">
				{TOKEN_AUTH_LABELS[values.tokenAuthMethod] ?? values.tokenAuthMethod}
			</Select.Trigger>
			<Select.Content>
				{#each Object.entries(TOKEN_AUTH_LABELS) as [value, text] (value)}
					<Select.Item label={text} {value} />
				{/each}
			</Select.Content>
		</Select.Root>
	</SettingsField>
</SettingsFields>
<SettingsToggles>
	<SettingsToggle
		hint="On the sign-in page and for protected apps"
		id="enabled"
		label="Enabled"
		name="enabled"
		bind:checked={values.enabled}
	/>
	<SettingsToggle
		hint="Turn it off only for a provider that doesn't support it"
		id="pkce"
		label="PKCE"
		name="pkce"
		bind:checked={values.pkce}
	/>
	<SettingsToggle
		hint="Signing out of Homerun ends the session there too"
		id="signOutOfProvider"
		label="Sign out of the provider too"
		name="signOutOfProvider"
		bind:checked={values.signOutOfProvider}
	/>
</SettingsToggles>
