<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { ShieldCheck } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import BlockedNav from "#lib/components/monitoring/blocked-nav.svelte";
	import { title } from "#lib/store/title.js";

	const { children, data } = $props();

	const creating = $derived(
		page.route.id === "/(protected)/monitoring/crowdsec/new",
	);

	onMount(() => title.set("Monitoring · CrowdSec"));
</script>

{#snippet setup()}
	<EmptyState
		icon={ShieldCheck}
		subtitle="Connect a CrowdSec Local API to see and manage its decisions here."
		title="CrowdSec isn't set up"
	>
		<Button href={resolve("/(protected)/settings/ip-bans")} variant="outline">
			Set it up
		</Button>
	</EmptyState>
{/snippet}

{#if creating}
	{#if data.crowdsecConfigured}
		{@render children()}
	{:else}
		<div class="page">{@render setup()}</div>
	{/if}
{:else}
	<BlockedNav crowdsec={data.crowdsecConfigured}>
		{#if data.crowdsecConfigured}
			{@render children()}
		{:else}
			{@render setup()}
		{/if}
	</BlockedNav>
{/if}
