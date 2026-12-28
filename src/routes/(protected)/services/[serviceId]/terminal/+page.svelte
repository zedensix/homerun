<script lang="ts">
	import { resolve } from "$app/paths";
	import { Terminal } from "@lucide/svelte";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import State from "#lib/components/status/state.svelte";
	import WebTerminal from "#lib/components/web-terminal.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Terminal`));

	let connected = $state(false);

	const running = $derived(
		Boolean(svc.containerId || svc.swarmServiceId) &&
			svc.currentStatus === "running",
	);

	const sessionRoutes = {
		close: "/(protected)/services/[serviceId]/terminal/[sessionId]/close",
		input: "/(protected)/services/[serviceId]/terminal/[sessionId]/input",
		resize: "/(protected)/services/[serviceId]/terminal/[sessionId]/resize",
		stream: "/(protected)/services/[serviceId]/terminal/[sessionId]/stream",
	} as const;
</script>

{#if running}
	<div class="flex flex-col gap-3">
		<p class="text-text-muted flex flex-wrap items-center gap-x-4 gap-y-1">
			<State
				label={connected ? "Connected" : "Not connected"}
				tone={connected ? "ok" : "off"}
			/>
			This is a shell in the live container: what you run here can break it.
		</p>
		<div class="border-border overflow-hidden rounded-xl border">
			<WebTerminal
				onState={(state) => (connected = state.connected)}
				openUrl={resolve("/(protected)/services/[serviceId]/terminal/open", {
					serviceId: svc.id,
				})}
				sessionUrl={(action, sessionId) =>
					resolve(sessionRoutes[action], { serviceId: svc.id, sessionId })}
			/>
		</div>
	</div>
{:else}
	<EmptyState
		icon={Terminal}
		subtitle="Deploy or start it first, a terminal needs a live container."
		title="This service isn't running"
	/>
{/if}
