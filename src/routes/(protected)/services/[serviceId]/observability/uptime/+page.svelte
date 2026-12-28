<script lang="ts">
	import { Eraser, HeartPulse } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import Probe from "./probe.svelte";

	const { data } = $props();

	onMount(() => title.set(`${data.serviceLabel} · Uptime`));

	const enabled = $derived(data.service.uptimeEnabled);
	const recorded = $derived(
		data.uptime.internal.length > 0 || data.uptime.external.length > 0,
	);

	let toggling = $state(false);
	let clearing = $state(false);
	let clearForm = $state<HTMLFormElement>();

	const INTERNAL_HINTS = [
		"The app's own logs: its port isn't answering.",
		"The container port under Settings, Networking matches what the app listens on.",
		"The app listens on 0.0.0.0, not 127.0.0.1.",
	];
	const EXTERNAL_HINTS = [
		"The hostname's DNS points at this server, or at your tunnel.",
		"The service was redeployed after its domain or login wall changed.",
		"Its certificate was issued: Traefik's logs say so.",
		"Behind Pangolin, the target is this server's port 443 over https, not 80.",
	];
</script>

{#snippet toggle()}
	<form
		action="?/setUptime"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't change the uptime checks.",
				loading: "Saving the uptime checks",
				onSettled: () => {
					toggling = false;
				},
				onStart: () => {
					toggling = true;
				},
				success: (result) =>
					result?.uptimeEnabled
						? "Uptime checks are on."
						: "Uptime checks are off.",
			}),
		)}
	>
		<input
			name="uptimeEnabled"
			type="hidden"
			value={enabled ? "false" : "true"}
		/>
		<Button
			disabled={toggling}
			type="submit"
			variant={enabled ? "outline" : "default"}
			>{enabled ? "Turn off" : "Turn on"}</Button
		>
	</form>
{/snippet}

{#if enabled}
	<div class="flex flex-wrap items-center justify-between gap-3">
		<p class="text-text-muted">Checked every minute.</p>
		<div class="flex items-center gap-2">
			{#if recorded}
				<RowMenu disabled={clearing} label="More actions">
					<DropdownMenu.Item onSelect={() => clearForm?.requestSubmit()}>
						<Eraser class="size-4" />
						Clear heartbeats
					</DropdownMenu.Item>
				</RowMenu>
			{/if}
			{@render toggle()}
		</div>
	</div>
	<div class="grid gap-x-14 gap-y-12 lg:grid-cols-2">
		<Probe
			beats={data.uptime.external}
			hints={EXTERNAL_HINTS}
			skipped={data.externalSkipped}
			title="From its hostname"
		/>
		<Probe
			beats={data.uptime.internal}
			hints={INTERNAL_HINTS}
			title="From the network"
		/>
	</div>
	<form
		bind:this={clearForm}
		action="?/clearHeartbeats"
		class="hidden"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't clear the heartbeats.",
				loading: "Clearing heartbeats",
				onSettled: () => {
					clearing = false;
				},
				onStart: () => {
					clearing = true;
				},
				success: "Heartbeats cleared.",
			}),
		)}
	></form>
{:else}
	<EmptyState
		icon={HeartPulse}
		subtitle="Check every minute that it answers, and hear about it when it stops."
		title="Uptime checks are off"
	>
		{@render toggle()}
	</EmptyState>
{/if}
