<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";

	import PageHeader from "#lib/components/page/header.svelte";
	import State from "#lib/components/status/state.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";

	const { children, data } = $props();

	const KIND_LABELS: Record<string, string> = {
		bitbucket: "Bitbucket",
		gitea: "Gitea",
		github: "GitHub App",
		gitlab: "GitLab",
	};

	const params = $derived({ providerId: data.provider.id });
	const settingsHref = $derived(
		resolve("/(protected)/git-providers/[providerId]/settings", params),
	);
	const tabs = $derived([
		{
			href: resolve("/(protected)/git-providers/[providerId]", params),
			id: "connection",
			label: "Connection",
		},
		...(data.canWrite
			? [{ href: settingsHref, id: "settings", label: "Settings" }]
			: []),
	]);
	const kind = $derived(KIND_LABELS[data.provider.kind] ?? data.provider.kind);
</script>

<div class="page">
	<PageHeader
		description={data.provider.baseUrl
			? `${kind} at ${data.provider.baseUrl}`
			: kind}
		title={data.provider.name}
	>
		{#snippet aside()}
			{#if !data.provider.enabled}
				<State label="Disabled" tone="off" />
			{:else if data.connection}
				<State label="Connected" tone="ok" />
			{:else}
				<State label="Not connected" tone="off" />
			{/if}
		{/snippet}
	</PageHeader>

	<TabNav
		active={page.route.id?.endsWith("/settings") ? "settings" : "connection"}
		{tabs}
	>
		{@render children()}
	</TabNav>
</div>
