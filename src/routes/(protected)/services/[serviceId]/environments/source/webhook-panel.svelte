<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import CheckBox from "#lib/components/check-box.svelte";
	import CopyBox from "#lib/components/copy/box.svelte";
	import State from "#lib/components/status/state.svelte";
	import type { PushWebhookDetails } from "#lib/services/git/webhook.service.js";

	interface Props {
		autoDeployOnPush: boolean;
		gitPollEnabled: boolean;
		gitRef: string;
		labelClass: string;
		previewOf: { canary: boolean; id: string; name: string } | null;
		pushWebhook: PushWebhookDetails | null;
		serviceId: string;
	}

	let {
		autoDeployOnPush,
		gitPollEnabled = $bindable(),
		gitRef,
		labelClass,
		previewOf,
		pushWebhook,
		serviceId,
	}: Props = $props();

	const reconnectHref = $derived(
		pushWebhook?.reconnect
			? `/api/v1/git-providers/${pushWebhook.reconnect.providerId}/connect?${new URLSearchParams({ returnTo: `/services/${serviceId}/environments/source` })}`
			: null,
	);
</script>

{#if pushWebhook}
	<div class="flex flex-col gap-4">
		{#if pushWebhook.registered}
			<State
				label="Webhook on {pushWebhook.providerName ??
					'the provider'} is in place"
				tone="ok"
			/>
		{:else}
			{#if pushWebhook.error}
				<p class="text-warn">{pushWebhook.error}</p>
			{/if}
			{#if pushWebhook.reconnect && reconnectHref}
				<div class="flex flex-wrap items-center gap-3">
					<p class="text-text-muted flex-1">
						The connection to {pushWebhook.reconnect.providerName}
						doesn't allow adding webhooks. Reconnect it to grant webhook access, and
						Homerun registers the webhook right after.
					</p>
					<Button data-sveltekit-reload href={reconnectHref}>
						Reconnect {pushWebhook.reconnect.providerName}
					</Button>
				</div>
			{/if}
			{#if pushWebhook.polling}
				<p class="text-text-muted">
					Until the webhook is in place, Homerun checks {gitRef} for new commits every
					two minutes and deploys when it moves.
				</p>
			{/if}
			<p class="text-text-muted">
				Add a webhook in the repository's settings with this URL and secret,
				sending push events as JSON. GitLab calls the secret a "secret token".
			</p>
			{#if pushWebhook.url}
				<div>
					<p class={labelClass}>Payload URL</p>
					<CopyBox label="webhook URL" value={pushWebhook.url} />
				</div>
			{/if}
			<div>
				<p class={labelClass}>Secret</p>
				<CopyBox label="webhook secret" value={pushWebhook.secret} />
			</div>
		{/if}
	</div>
{/if}
{#if autoDeployOnPush}
	<CheckBox
		helperText="Checks for new commits every two minutes, for a dashboard the provider can't reach. Always on while the webhook isn't in place."
		id="gitPollEnabled"
		label="Poll the branch for pushes"
		name="gitPollEnabled"
		bind:checked={gitPollEnabled}
	/>
{/if}
{#if previewOf?.canary}
	<p class="text-text-muted">
		This service is the release channel canary of
		<a
			class="text-accent hover:underline"
			href={resolve("/(protected)/services/[serviceId]/environments/channels", {
				serviceId: previewOf.id,
			})}
		>
			{previewOf.name}
		</a>. It mirrors that service's settings, deploys every push to its canary
		branch and is removed when channels are turned off.
	</p>
{:else if previewOf}
	<p class="text-text-muted">
		This service is a pull request preview of
		<a
			class="text-accent hover:underline"
			href={resolve("/(protected)/services/[serviceId]/environments/previews", {
				serviceId: previewOf.id,
			})}
		>
			{previewOf.name}
		</a>. It follows the pull request and is removed when it closes.
	</p>
{:else}
	<p class="text-text-muted">
		Previews of pull requests are under
		<a
			class="text-accent hover:underline"
			href={resolve("/(protected)/services/[serviceId]/environments/previews", {
				serviceId,
			})}
		>
			Deployments, Previews</a
		>.
	</p>
{/if}
