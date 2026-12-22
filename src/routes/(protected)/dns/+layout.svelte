<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { ArrowRightLeft, Globe, KeyRound, Waypoints } from "@lucide/svelte";
	import { onMount } from "svelte";

	import TabNav, { type NavTab } from "#lib/components/tab-nav.svelte";
	import { title } from "#lib/store/title.js";

	const { children } = $props();

	onMount(() => title.set("DNS"));

	const tabs = $derived<(NavTab & { href: string })[]>([
		{
			href: resolve("dns"),
			icon: Globe,
			description: "Your domains and their records",
			id: "domains",
			label: "Domains",
		},

		{
			href: resolve("dns/providers"),
			icon: KeyRound,
			description: "Cloudflare, Route 53 and other DNS accounts",
			id: "providers",
			label: "Providers",
		},
		{
			href: resolve("dns/pangolin"),
			icon: Waypoints,
			description: "Domains routed through a Pangolin server",
			id: "pangolin",
			label: "Pangolin",
		},
		{
			href: resolve("dns/edge"),
			icon: ArrowRightLeft,
			description: "Hostnames moved from Pangolin to this server, one by one",
			id: "edge",
			label: "Move off Pangolin",
		},
	]);

	const activeTabId = $derived(
		page.url.pathname.startsWith(resolve("dns/providers"))
			? "providers"
			: page.url.pathname.startsWith(resolve("dns/pangolin"))
				? "pangolin"
				: page.url.pathname.startsWith(resolve("dns/edge"))
					? "edge"
					: "domains",
	);
</script>

<div class="p-5 md:p-6">
	<div class="mb-6">
		<h1 class="text-text text-lg font-semibold tracking-tight max-md:hidden">
			DNS
		</h1>
		<p class="text-text-muted mt-1 text-sm">
			Your domains and the DNS providers they live at. A service's hostname
			under a managed domain gets its record created and removed with it.
		</p>
	</div>

	<TabNav active={activeTabId} {tabs}>
		{@render children()}
	</TabNav>
</div>
