<script lang="ts">
	import { resolve } from "$app/paths";

	import State from "#lib/components/status/state.svelte";

	interface Props {
		/** What doesn't work while the webhook isn't registered. */
		missing: string;
		serviceId: string;
		webhook: { providerName: string | null; registered: boolean };
	}

	const { missing, serviceId, webhook }: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
	{#if webhook.registered}
		<State
			label="Webhook on {webhook.providerName ?? 'the provider'}"
			tone="ok"
		/>
	{:else}
		<State label="No webhook" tone="busy" />
		<p class="text-text-muted">
			{missing} Its address and secret are under
			<a
				class="text-accent font-semibold hover:underline"
				href={resolve("/(protected)/services/[serviceId]/environments/source", {
					serviceId,
				})}>Settings, Source</a
			>.
		</p>
	{/if}
</div>
