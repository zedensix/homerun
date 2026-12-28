<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { History, LayoutDashboard, Menu, Server } from "@lucide/svelte";

	import { mayVisit, type Permissions } from "#lib/auth/permissions.js";
	import type { UiMode } from "#lib/ui/mode.js";
	import { sidebarNav } from "#lib/ui/nav.js";

	const { permissions, uiMode }: { permissions: Permissions; uiMode: UiMode } =
		$props();

	const activeMain = $derived(
		sidebarNav(permissions, uiMode, page.url.pathname).main.find(
			(item) => item.active,
		)?.label,
	);

	const items = $derived(
		[
			{ href: resolve(""), icon: LayoutDashboard, label: "Overview" },
			{ href: resolve("services"), icon: Server, label: "Services" },
			{ href: resolve("deployments"), icon: History, label: "Deployments" },
		].filter((item) => mayVisit(permissions, item.href)),
	);
	const active = $derived(
		page.url.pathname !== resolve("more") &&
			items.some((item) => item.label === activeMain)
			? activeMain
			: "More",
	);
</script>

<nav
	class="border-border bg-side flex shrink-0 border-t px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden"
	aria-label="Main"
	data-slot="mobile-tab-bar"
>
	{#each [...items, { href: resolve("more"), icon: Menu, label: "More" }] as item (item.label)}
		{const current = $derived(item.label === active)}
		<a
			class="flex h-13 flex-1 flex-col items-center justify-center gap-1 text-[0.75rem] leading-4 {current
				? 'text-text font-bold'
				: 'text-text-muted font-medium'}"
			aria-current={current ? "page" : undefined}
			href={item.href}
		>
			<item.icon
				class="size-5 {current ? 'text-accent' : 'text-text-subtle'}"
			/>
			{item.label}
		</a>
	{/each}
</nav>
