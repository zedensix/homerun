<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";

	import SectionNav from "#lib/components/section-nav.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import SettingsShell from "#lib/components/settings/shell.svelte";
	import { visibleItems } from "#lib/ui/mode.js";

	const { data, children } = $props();

	const onOwnPage = $derived(
		page.route.id?.startsWith("/(protected)/settings/migrate/") ?? false,
	);

	const networking = [
		{
			href: resolve("settings/networking"),
			id: "settings/networking",
			label: "Traefik",
		},
		{ href: resolve("settings/tls"), id: "settings/tls", label: "Certificate" },
		{
			href: resolve("settings/error-pages"),
			id: "settings/error-pages",
			label: "Error pages",
		},
		{
			href: resolve("settings/ip-bans"),
			id: "settings/ip-bans",
			label: "IP bans",
		},
	];
	const inNetworking = $derived(
		networking.some(
			(section) => page.route.id === `/(protected)/${section.id}`,
		),
	);
	const sections = $derived(
		visibleItems(data.uiMode, networking, page.url.pathname),
	);

	onMount(() => {
		const [first] = (page.url.searchParams.get("highlight") ?? "").split(",");
		if (first) {
			document
				.getElementById(first)
				?.scrollIntoView({ behavior: "smooth", block: "center" });
		}
	});
</script>

{#if onOwnPage}
	{@render children()}
{:else}
	<SettingsShell>
		{#if inNetworking}
			<SettingsHeading title="Networking" />
			{#if sections.length > 1}
				<SectionNav label="Networking" {sections} />
			{/if}
		{/if}
		{@render children()}
	</SettingsShell>
{/if}
