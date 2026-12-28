<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import type { Snippet } from "svelte";

	import TabNav from "#lib/components/tab-nav.svelte";
	import { DEFAULT_UI_MODE, visibleIn } from "#lib/ui/mode.js";

	import SettingsHeading from "./heading.svelte";
	import SettingsShell from "./shell.svelte";

	interface Props {
		action?: Snippet;
		active: "apps" | "methods" | "protected";
		children: Snippet;
	}

	const { action, active, children }: Props = $props();

	const tabs = $derived(
		[
			{ href: resolve("authentication"), id: "methods", label: "Methods" },
			{
				href: resolve("authentication/protected"),
				id: "protected",
				label: "Protected apps",
			},
			{ href: resolve("idp"), id: "apps", label: "Apps using Homerun" },
		].filter(
			(tab) =>
				tab.id === active ||
				tab.id !== "apps" ||
				visibleIn(page.data.uiMode ?? DEFAULT_UI_MODE, "/idp"),
		),
	);
</script>

<SettingsShell>
	<SettingsHeading {action} title="Sign-in" />
	<TabNav {active} {tabs}>{@render children()}</TabNav>
</SettingsShell>
