<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import {
		callbackUrlProblem,
		originProblem,
	} from "#lib/auth/oidc-provider.js";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import UrlListInput from "#lib/components/url-list-input.svelte";

	export interface OauthEnvironmentFieldValues {
		allowedOrigins: string[];
		allowLocalhost: boolean;
		name: string;
		redirectUris: string[];
	}

	interface Props {
		idPrefix?: string;
		values: OauthEnvironmentFieldValues;
	}

	const { idPrefix = "env", values }: Props = $props();

	/** What the app receives on a successful sign-in at this callback. */
	function callbackPreview(url: string): string {
		const separator = url.includes("?") ? "&" : "?";
		return `→ ${url}${separator}code=…&state=…`;
	}
</script>

<SettingsField for="{idPrefix}-name" label="Environment">
	<Input
		id="{idPrefix}-name"
		maxlength={32}
		name="environmentName"
		placeholder="production"
		required
		bind:value={values.name}
	/>
</SettingsField>
<SettingsField
	for="{idPrefix}-redirectUris"
	hint="Exactly as the app sends it. Its OIDC settings usually show it as the callback or redirect URL"
	label="Callback URLs"
>
	<UrlListInput
		addLabel="Add callback URL"
		id="{idPrefix}-redirectUris"
		name="redirectUris"
		placeholder={values.allowLocalhost
			? "http://localhost:3000/auth/callback"
			: "https://grafana.example.com/login/generic_oauth"}
		preview={callbackPreview}
		validate={(url) => callbackUrlProblem(url, values.allowLocalhost)}
		bind:values={values.redirectUris}
	/>
</SettingsField>
<SettingsField
	for="{idPrefix}-allowedOrigins"
	hint="Only for apps that sign in from the browser itself. Requests from any other origin are refused"
	label="Authorized origins"
>
	<UrlListInput
		addLabel="Add origin"
		id="{idPrefix}-allowedOrigins"
		name="allowedOrigins"
		placeholder="https://app.example.com"
		validate={(origin) => originProblem(origin, values.allowLocalhost)}
		bind:values={values.allowedOrigins}
	/>
</SettingsField>
<SettingsToggles>
	<SettingsToggle
		hint="For running the app on your machine. Leave it off in production: anything on a person's computer could receive their sign-in"
		id="{idPrefix}-allowLocalhost"
		label="Allow localhost"
		name="allowLocalhost"
		bind:checked={values.allowLocalhost}
	/>
</SettingsToggles>
