<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import { CLAUDE_MCP_CALLBACK } from "#lib/auth/oidc-provider.js";
	import Alert from "#lib/components/alert.svelte";
	import OauthAppCredentials from "#lib/components/oauth/app-credentials.svelte";
	import OauthAppFields, {
		type OauthAppFieldValues,
	} from "#lib/components/oauth/app-fields.svelte";
	import OauthEnvironmentFields, {
		type OauthEnvironmentFieldValues,
	} from "#lib/components/oauth/environment-fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let submitting = $state(false);
	const values = $state<OauthAppFieldValues>({
		confidential: true,
		enableEndSession: true,
		name: "",
		requirePkce: false,
		skipConsent: true,
		tokenAuthMethod: "client_secret_basic",
	});
	const environment = $state<OauthEnvironmentFieldValues>({
		allowedOrigins: [""],
		allowLocalhost: false,
		name: "production",
		redirectUris: [""],
	});

	onMount(() => title.set("Register an app"));

	const isClaude = $derived(
		environment.redirectUris.includes(CLAUDE_MCP_CALLBACK),
	);

	function useClaudePreset() {
		values.confidential = true;
		values.enableEndSession = false;
		values.name = "Claude";
		environment.redirectUris = [CLAUDE_MCP_CALLBACK];
		values.requirePkce = true;
		values.tokenAuthMethod = "client_secret_post";
		values.skipConsent = false;
	}
</script>

<div class="page">
	<PageHeader
		description={form?.created
			? "Paste these into the app. Most only need the discovery URL, the client ID and the secret."
			: "It gets a Sign in with Homerun button, with the same accounts and rules as here."}
		title={form?.created
			? `${form.created.name} is registered`
			: "Register an app"}
	/>

	{#if !data.issuer}
		<Alert title="Set the Dashboard URL first" variant="warning">
			It's the address Homerun signs people in as.
			{#snippet actions()}
				<Button
					href="{resolve('settings')}?highlight=authOrigin"
					size="sm"
					variant="outline">Open settings</Button
				>
			{/snippet}
		</Alert>
	{:else if form?.created}
		<OauthAppCredentials
			clientId={form.created.clientId}
			clientSecret={form.created.clientSecret}
			endpointBase={data.endpointBase ?? data.issuer}
			issuer={data.issuer}
		/>
		{#if isClaude && data.mcpUrl}
			<p class="text-text-muted">
				In Claude, open Settings, Connectors, Add custom connector. Paste
				<code class="text-text wrap-anywhere">{data.mcpUrl}</code> as the URL, and
				this client ID and secret under Advanced settings.
			</p>
		{/if}
		<div><Button href={resolve("idp")}>Done</Button></div>
	{:else}
		{#if data.mcpUrl}
			<div class="border-border border-y">
				<SettingRow
					hint="Fills in what Claude needs to reach Homerun's MCP server"
					label="Connecting Claude?"
				>
					<Button onclick={useClaudePreset} variant="outline"
						>Claude connector</Button
					>
				</SettingRow>
			</div>
		{/if}
		<SettingsForm
			id="new-app"
			action="?/create"
			disabled={submitting}
			submitLabel="Register app"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't register the app.",
					loading: "Registering the app",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: "App registered.",
				}),
			)}
		>
			{#if form?.error}<Alert>{form.error}</Alert>{/if}
			<OauthAppFields {values} />
			<PageSection
				description="You can add staging or development later, each with its own callbacks and secrets."
				title="First environment"
			>
				<OauthEnvironmentFields values={environment} />
			</PageSection>
			{#snippet actions()}
				<Button href={resolve("idp")} variant="ghost">Cancel</Button>
			{/snippet}
		</SettingsForm>
	{/if}
</div>
