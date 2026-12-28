<script lang="ts">
	import { resolve } from "$app/paths";
	import type { Snippet } from "svelte";

	import TabNav from "#lib/components/tab-nav.svelte";

	import SettingsHeading from "./heading.svelte";
	import SettingsShell from "./shell.svelte";

	interface Props {
		action: Snippet;
		active: "accounts" | "people";
		children: Snippet;
	}

	const { action, active, children }: Props = $props();

	const tabs = [
		{ href: resolve("users"), id: "people", label: "People" },
		{
			href: resolve("service-accounts"),
			id: "accounts",
			label: "Service accounts",
		},
	];
</script>

<SettingsShell>
	<SettingsHeading {action} title="People" />
	<TabNav {active} {tabs}>{@render children()}</TabNav>
</SettingsShell>
