<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import Alert from "#lib/components/alert.svelte";
	import OauthAppCredentials from "#lib/components/oauth/app-credentials.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import SettingsValueList from "#lib/components/settings/value-list.svelte";
	import { formatDate, timeAgo } from "#lib/ui/formatting.js";

	const { data, form } = $props();
	const app = $derived(data.app);

	const facts = $derived([
		{ label: "People", value: String(data.activity.users) },
		{
			label: "Last sign-in",
			value: data.activity.lastUsedAt
				? timeAgo(data.activity.lastUsedAt)
				: "Never",
		},
		{ label: "Registered", value: formatDate(app.createdAt) },
		{
			label: "Client",
			value: app.confidential
				? `Confidential, sends its secret ${app.tokenAuthMethod === "client_secret_post" ? "in the request body" : "in a Basic header"}`
				: "Public, no secret",
		},
		{
			label: "PKCE",
			value: app.requirePkce || !app.confidential ? "Required" : "Optional",
		},
		{
			label: "Consent screen",
			value: app.skipConsent ? "Skipped" : "Asked once per person",
		},
		{
			label: "Single sign-out",
			value: app.enableEndSession ? "Allowed" : "Off",
		},
		{
			label: "Scopes",
			value: (app.scopes.length > 0
				? app.scopes
				: ["openid", "profile", "email", "groups"]
			).join(", "),
		},
	]);
</script>

{#if app.disabled}
	<Alert title="This app is off" variant="warning">
		Nobody can start a new sign-in. People already signed in keep their access
		until it expires.
	</Alert>
{/if}

{#if form && "error" in form && form.error}
	<Alert>{form.error}</Alert>
{/if}

{#if data.issuer}
	<PageSection
		description="Most apps only need the discovery URL, the client ID and the secret."
		title="Connect the app"
	>
		<OauthAppCredentials
			clientId={app.clientId}
			endpointBase={data.endpointBase ?? data.issuer}
			issuer={data.issuer}
		/>
		{#if app.confidential}
			<p class="text-text-subtle text-xs">
				Lost the secret?
				<a
					class="text-accent hover:underline"
					href={resolve("/(protected)/idp/[appId]/environments", {
						appId: app.id,
					})}>Create a new one under Environments</a
				>, then revoke the old one.
			</p>
		{/if}
	</PageSection>

	<div class="border-border border-y">
		<SettingRow
			hint="Signs you in as this app would and shows what it receives. Nothing is changed"
			label="Test sign-in"
		>
			<form action="?/test" method="POST">
				<Button disabled={app.disabled} type="submit" variant="outline"
					>Test sign-in</Button
				>
			</form>
		</SettingRow>
	</div>
{:else}
	<Alert title="Set the Dashboard URL first" variant="warning">
		It's the address Homerun signs people in as, so this app can't sign anyone
		in until it's set, under Settings.
	</Alert>
{/if}

<PageSection title="Details">
	<dl class="border-border divide-border divide-y border-y">
		{#each facts as fact (fact.label)}
			<div
				class="flex flex-col gap-x-6 gap-y-0.5 py-3 md:flex-row md:items-baseline"
			>
				<dt class="text-text-subtle shrink-0 md:w-48">{fact.label}</dt>
				<dd class="text-text min-w-0 wrap-anywhere">{fact.value}</dd>
			</div>
		{/each}
	</dl>
</PageSection>

<PageSection
	description="Where people are sent back after they sign in. Anything else is refused."
	title="Callback URLs"
>
	{#each data.environments as environment (environment.id)}
		<div class="flex flex-col gap-2">
			<h3 class="text-text font-semibold">
				{environment.name}{environment.allowLocalhost
					? ", localhost allowed"
					: ""}
			</h3>
			<SettingsValueList
				values={environment.redirectUris.map((uri, index) => ({
					label: `Callback ${index + 1}`,
					value: uri,
				}))}
			/>
			{#if environment.allowedOrigins.length > 0}
				<p class="text-text-subtle text-xs">
					Origins: {environment.allowedOrigins.join(", ")}
				</p>
			{/if}
		</div>
	{/each}
</PageSection>
