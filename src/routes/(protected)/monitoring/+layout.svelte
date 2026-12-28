<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Settings } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import { can } from "#lib/auth/permissions.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { visibleIn, visibleItems } from "#lib/ui/mode.js";

	const { children, data } = $props();

	/** Pages with a header of their own, reached from a tab or the menu rather than being one. */
	const STANDALONE = new Set([
		"/(protected)/monitoring/crowdsec/new",
		"/(protected)/monitoring/incidents/[incidentId]",
		"/(protected)/monitoring/settings",
		"/(protected)/monitoring/traces/[traceId]",
	]);

	const guarded = $derived(can(data.permissions, "settings", "read"));

	const tabs = $derived([
		{
			href: resolve("/(protected)/monitoring"),
			id: "monitoring",
			label: "Overview",
		},
		{
			href: resolve("/(protected)/monitoring/incidents"),
			id: "monitoring/incidents",
			label: "Incidents",
		},
		{
			href: resolve("/(protected)/monitoring/traces"),
			id: "monitoring/traces",
			label: "Traces",
		},
		...(guarded
			? [
					{
						href: resolve("/(protected)/monitoring/blocked"),
						id: "monitoring/blocked",
						label: "Blocked IPs",
					},
				]
			: []),
	]);

	const shown = $derived(visibleItems(data.uiMode, tabs, page.url.pathname));

	const active = $derived.by(() => {
		const route = page.route.id ?? "";
		if (route.includes("/monitoring/crowdsec")) {
			return "monitoring/blocked";
		}
		return (
			tabs.findLast((tab) => route.startsWith(`/(protected)/${tab.id}`))?.id ??
			"monitoring"
		);
	});
</script>

{#if STANDALONE.has(page.route.id ?? "")}
	{@render children()}
{:else}
	<div class="page">
		<PageHeader
			description="Traffic and health of the whole server."
			title="Monitoring"
		>
			{#snippet actions()}
				{#if guarded && visibleIn(data.uiMode, "monitoring/settings")}
					<RowMenu label="More actions">
						<DropdownMenu.Item
							onSelect={() => goto(resolve("/(protected)/monitoring/settings"))}
						>
							<Settings class="size-4" />
							Traces and log settings
						</DropdownMenu.Item>
					</RowMenu>
				{/if}
			{/snippet}
		</PageHeader>

		{#if shown.length > 1}
			<TabNav {active} tabs={shown}>
				{@render children()}
			</TabNav>
		{:else}
			{@render children()}
		{/if}
	</div>
{/if}
