<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";

	import PageHeader from "#lib/components/page/header.svelte";
	import State from "#lib/components/status/state.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import { currentHref } from "#lib/ui/mode.js";

	const { children, data } = $props();

	const params = $derived({ accountId: data.account.id });
	const tabs = $derived([
		{
			href: resolve("/(protected)/service-accounts/[accountId]", params),
			id: "keys",
			label: "API keys",
		},
		{
			href: resolve(
				"/(protected)/service-accounts/[accountId]/activity",
				params,
			),
			id: "activity",
			label: "Activity",
		},
		{
			href: resolve(
				"/(protected)/service-accounts/[accountId]/settings",
				params,
			),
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
	const onOwnPage = $derived(page.route.id?.endsWith("/keys/new") ?? false);
</script>

{#if onOwnPage}
	{@render children()}
{:else}
	<div class="page">
		<PageHeader title={data.account.name}>
			{#snippet aside()}
				<State
					label={data.account.disabled ? "Turned off" : "On"}
					tone={data.account.disabled ? "off" : "ok"}
				/>
			{/snippet}
		</PageHeader>

		<TabNav active={tabs.find((tab) => tab.href === current)?.id ?? ""} {tabs}>
			{@render children()}
		</TabNav>
	</div>
{/if}
