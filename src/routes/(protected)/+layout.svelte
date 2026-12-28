<script lang="ts">
	import { page } from "$app/state";
	import { modeStorageKey, setMode } from "mode-watcher";
	import { onMount } from "svelte";

	import ErrorBoundary from "#lib/components/error/boundary.svelte";
	import MobileTabBar from "#lib/components/mobile/tab-bar.svelte";
	import MobileTopBar from "#lib/components/mobile/top-bar.svelte";
	import SectionAside from "#lib/components/shell/section-aside.svelte";
	import Sidebar from "#lib/components/shell/sidebar.svelte";
	import { appearanceCss } from "#lib/ui/palettes.js";
	import { provideSubNav } from "#lib/ui/sub-nav.svelte.js";
	import { DEFAULT_SURFACE, effectiveSurface } from "#lib/ui/surfaces.js";

	const { data, children } = $props();

	const subNav = provideSubNav();
	const sectionTabs = $derived.by(() => {
		const entry = subNav.current;
		const path = page.url.pathname;
		return entry?.tabs.some(
			(tab) =>
				tab.href !== undefined &&
				(path === tab.href || path.startsWith(`${tab.href}/`)),
		)
			? entry
			: null;
	});

	// Seeds a browser that's never set a device-local theme override (no
	// mode-watcher localStorage entry yet, e.g. a first visit on a new
	// device) from the account's own saved preference, so signing in
	// somewhere new picks up the theme chosen on /profile/appearance instead
	// of defaulting to "system". A browser that already has its own
	// mode-watcher entry (set by a past visit here, or by that page itself)
	// is left alone : mode-watcher's own localStorage persistence owns it
	// from that point on.
	onMount(() => {
		if (
			data.preferences.theme !== "system" &&
			!localStorage.getItem(modeStorageKey.current)
		) {
			setMode(data.preferences.theme);
		}
	});

	const accentCss = $derived(
		data.preferences.preset ? "" : appearanceCss(data.preferences),
	);

	$effect(() => {
		document.documentElement.dataset.surface = effectiveSurface(
			data.preferences,
		);
		return () => {
			document.documentElement.dataset.surface = DEFAULT_SURFACE;
		};
	});
</script>

<svelte:head>
	{#if accentCss}
		{@html `<style>${accentCss}</style>`}
	{/if}
</svelte:head>

<div class="flex h-dvh overflow-hidden" data-slot="app-shell">
	<a
		class="bg-ink text-ink-foreground fixed top-4 left-4 z-60 rounded-md px-3 py-2 font-medium not-focus:sr-only"
		href="#main-content"
		onclick={(event) => {
			event.preventDefault();
			document.getElementById("main-content")?.focus();
		}}
	>
		Skip to content
	</a>
	<Sidebar
		permissions={data.permissions}
		readOnly={data.readOnly}
		uiMode={data.uiMode}
		user={data.user}
	/>
	<div
		class="panel flex min-w-0 flex-1 flex-col overflow-hidden max-md:border-0 md:order-3"
		data-slot="app-frame"
	>
		<MobileTopBar />
		<main
			class="relative flex-1 overflow-y-auto outline-none"
			id="main-content"
			tabindex="-1"
		>
			<ErrorBoundary class="page">
				{@render children()}
			</ErrorBoundary>
		</main>
		<ErrorBoundary compact>
			<MobileTabBar permissions={data.permissions} uiMode={data.uiMode} />
		</ErrorBoundary>
	</div>
	{#if sectionTabs}
		<SectionAside entry={sectionTabs} />
	{/if}
</div>
