<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";

	import PageHeader from "#lib/components/page/header.svelte";
	import State from "#lib/components/status/state.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";

	const { children, data } = $props();
	const host = $derived(data.host);

	const base = $derived(
		resolve("/(protected)/remote-hosts/[hostId]", { hostId: host.id }),
	);
	const tabs = $derived([
		{ href: base, id: "overview", label: "Overview" },
		...(host.kind === "agent"
			? [
					{ href: `${base}/logs`, id: "logs", label: "Logs" },
					{ href: `${base}/events`, id: "events", label: "Events" },
				]
			: []),
		{ href: `${base}/settings`, id: "settings", label: "Settings" },
	]);

	const activeTabId = $derived(
		tabs.find((tab) => page.route.id?.includes(`]/${tab.id}`))?.id ??
			"overview",
	);
</script>

<div class="page">
	<PageHeader
		description={(host.kind === "agent" ? host.agentUrl : host.dockerHost) ??
			undefined}
		title={host.name}
	>
		{#snippet aside()}
			{#if !host.enabled}
				<State label="Disabled" tone="off" />
			{:else if data.agentStatus?.reachable}
				<State label="Online" tone="ok" />
			{:else if data.agentStatus}
				<State
					label="Unreachable"
					title={data.agentStatus.error ?? undefined}
					tone="bad"
				/>
			{/if}
		{/snippet}
	</PageHeader>

	<TabNav active={activeTabId} {tabs}>
		{@render children()}
	</TabNav>
</div>
