<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";

	import PageHeader from "#lib/components/page/header.svelte";
	import State from "#lib/components/status/state.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";

	const { children, data } = $props();

	const params = $derived({ mailboxId: data.mailbox.id });
	const tabs = $derived([
		{
			href: resolve("/(protected)/mail/mailboxes/[mailboxId]", params),
			id: "overview",
			label: "Overview",
		},
		{
			href: resolve("/(protected)/mail/mailboxes/[mailboxId]/settings", params),
			id: "settings",
			label: "Settings",
		},
	]);
</script>

<div class="page">
	<PageHeader
		description={data.mailbox.displayName ?? undefined}
		title={data.mailbox.address}
	>
		{#snippet actions()}
			{#if !data.mailbox.enabled}<State label="Off" tone="off" />{/if}
		{/snippet}
	</PageHeader>
	<TabNav
		active={page.route.id?.endsWith("/settings") ? "settings" : "overview"}
		{tabs}>{@render children()}</TabNav
	>
</div>
