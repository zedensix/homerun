<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";

	import { can } from "#lib/auth/permissions.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import { currentHref } from "#lib/ui/mode.js";

	const { children, data } = $props();

	const tabs = $derived([
		{
			href: resolve("/(protected)/notifications/settings"),
			id: "general",
			label: "General",
		},
		...(can(data.permissions, "notifications", "read")
			? [
					{
						href: resolve("/(protected)/notifications/settings/channels"),
						id: "channels",
						label: "Channels",
					},
				]
			: []),
	]);

	const current = $derived(
		currentHref(
			page.url.pathname,
			tabs.map((tab) => tab.href),
		),
	);
	const onOwnPage = $derived(page.route.id?.endsWith("/channels/new") ?? false);
</script>

{#if onOwnPage}
	{@render children()}
{:else}
	<div class="page">
		<PageHeader
			description="What Homerun tells you about, and where."
			title="Notification settings"
		/>

		<TabNav active={tabs.find((tab) => tab.href === current)?.id ?? ""} {tabs}>
			{@render children()}
		</TabNav>
	</div>
{/if}
