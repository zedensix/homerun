<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import type { Snippet } from "svelte";

	import SectionNav from "#lib/components/section-nav.svelte";
	import { DEFAULT_UI_MODE, visibleIn } from "#lib/ui/mode.js";

	interface Props {
		children: Snippet;
		/** Whether a CrowdSec Local API is connected, which gives it its alerts and blocklist. */
		crowdsec: boolean;
	}

	const { children, crowdsec }: Props = $props();

	const sections = $derived([
		{
			href: resolve("/(protected)/monitoring/blocked"),
			label: "Banned",
		},
		{
			href: resolve("/(protected)/monitoring/blocked/services"),
			label: "By service",
		},
		...(visibleIn(page.data.uiMode ?? DEFAULT_UI_MODE, "monitoring/crowdsec")
			? [
					{
						href: resolve("/(protected)/monitoring/crowdsec"),
						label: "CrowdSec",
					},
					...(crowdsec
						? [
								{
									href: resolve("/(protected)/monitoring/crowdsec/alerts"),
									label: "Alerts",
								},
								{
									href: resolve("/(protected)/monitoring/crowdsec/blocklist"),
									label: "Community blocklist",
								},
							]
						: []),
				]
			: []),
	]);
</script>

<SectionNav label="Blocked addresses" {sections}>
	{@render children()}
</SectionNav>
