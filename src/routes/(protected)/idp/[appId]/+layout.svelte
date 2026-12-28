<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";

	import OauthAppToggle from "#lib/components/oauth/app-toggle.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import State from "#lib/components/status/state.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import { title } from "#lib/store/title.js";
	import { currentHref } from "#lib/ui/mode.js";

	const { data, children } = $props();
	const app = $derived(data.app);

	onMount(() => title.set(app.name));

	const tabs = $derived([
		{
			href: resolve("/(protected)/idp/[appId]", { appId: app.id }),
			id: "overview",
			label: "Overview",
		},
		{
			href: resolve("/(protected)/idp/[appId]/environments", {
				appId: app.id,
			}),
			id: "environments",
			label: "Environments",
		},
		{
			href: resolve("/(protected)/idp/[appId]/users", { appId: app.id }),
			id: "users",
			label: "People",
		},
		{
			href: resolve("/(protected)/idp/[appId]/settings", { appId: app.id }),
			id: "settings",
			label: "Settings",
		},
	]);

	const current = $derived(
		currentHref(
			page.url.pathname,
			tabs.map((tab) => tab.href),
		),
	);
	const active = $derived(tabs.find((tab) => tab.href === current)?.id ?? "");
</script>

<div class="page">
	<PageHeader title={app.name}>
		{#snippet aside()}
			<State
				label={app.disabled ? "Off" : "On"}
				tone={app.disabled ? "off" : "ok"}
			/>
		{/snippet}
		{#snippet actions()}
			{#if active === "overview"}<OauthAppToggle {app} />{/if}
		{/snippet}
	</PageHeader>

	<TabNav {active} {tabs}>
		{@render children()}
	</TabNav>
</div>
