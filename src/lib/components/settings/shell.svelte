<script lang="ts">
	import { page } from "$app/state";
	import { onMount, type Snippet } from "svelte";

	import SideNav from "#lib/components/page/side-nav.svelte";
	import { getSetupStatus } from "#lib/remote/setup.remote.js";
	import { title } from "#lib/store/title.js";
	import { DEFAULT_UI_MODE } from "#lib/ui/mode.js";

	import { settingsNav } from "./nav.js";

	const { children }: { children: Snippet } = $props();

	const setup = getSetupStatus();
	const nav = $derived(
		settingsNav(
			page.data.permissions ?? {},
			page.data.uiMode ?? DEFAULT_UI_MODE,
			page.url.pathname,
			Object.keys(setup.current?.issuesByField ?? {}),
		),
	);

	onMount(() => {
		title.set("Settings");
	});
</script>

<div class="page">
	<header class="flex min-w-0 flex-col gap-1" data-slot="page-header">
		<h1
			class="text-text text-[1.625rem] leading-9 font-bold tracking-[-0.02em] md:text-2xl"
		>
			Settings
		</h1>
		<p class="text-text-muted">For everyone on this Homerun.</p>
	</header>

	<SideNav active={nav.active} items={nav.items} label="Settings">
		{@render children()}
	</SideNav>
</div>
