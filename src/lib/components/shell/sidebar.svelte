<script lang="ts">
	import { page } from "$app/state";
	import { ChevronRight, Settings } from "@lucide/svelte";

	import { can, type Permissions } from "#lib/auth/permissions.js";
	import AppVersion from "#lib/components/app-version.svelte";
	import BrandMark from "#lib/components/brand/mark.svelte";
	import ErrorBoundary from "#lib/components/error/boundary.svelte";
	import GlobalSearch from "#lib/components/global-search.svelte";
	import NotificationBell from "#lib/components/notification/bell.svelte";
	import ProfileMenu from "#lib/components/profile-menu.svelte";
	import type { UiMode } from "#lib/ui/mode.js";
	import { allNavItems, type NavEntry, sidebarNav } from "#lib/ui/nav.js";

	interface Props {
		permissions: Permissions;
		readOnly: boolean;
		uiMode: UiMode;
		user: {
			email?: string | null;
			image?: string | null;
			name?: string | null;
		};
	}

	const { permissions, readOnly, uiMode, user }: Props = $props();

	const nav = $derived(sidebarNav(permissions, uiMode, page.url.pathname));

	/** An entry's row: filled when it's the page in view. */
	function rowClass(active: boolean): string {
		return `flex w-full items-center gap-2.5 rounded-md px-2.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
			active
				? "bg-surface-2 text-text font-semibold"
				: "text-text-muted hover:bg-surface-2 font-medium"
		}`;
	}
</script>

{#snippet link(item: NavEntry)}
	<a
		class="{rowClass(item.active)} h-9"
		aria-current={item.active ? "page" : undefined}
		href={item.href}
	>
		<item.icon
			class="size-4 shrink-0 {item.active ? 'text-accent' : 'text-text-subtle'}"
		/>
		{item.label}
	</a>
{/snippet}

<aside
	class="hidden w-60 shrink-0 flex-col gap-5 px-4 py-5 md:order-1 md:flex"
	data-slot="app-sidebar"
>
	<div class="flex h-9 items-center justify-between pl-2.5">
		<BrandMark />
		<ErrorBoundary compact>
			<NotificationBell notify />
		</ErrorBoundary>
	</div>
	<ErrorBoundary compact>
		<GlobalSearch navItems={allNavItems} {permissions} />
	</ErrorBoundary>
	<nav
		class="-mx-4 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4"
		aria-label="Main"
	>
		<div class="flex flex-col gap-0.5">
			{#each nav.main as item (item.label)}{@render link(item)}{/each}
		</div>
		<div class="flex flex-col gap-0.5">
			{#each nav.groups as group (group.label)}
				<a
					class="{rowClass(false)} h-9"
					aria-expanded={group.active}
					href={group.items[0].href}
				>
					<group.icon class="text-text-subtle size-4 shrink-0" />
					<span class="flex-1">{group.label}</span>
					<ChevronRight
						class="text-text-subtle size-3.5 {group.active ? 'rotate-90' : ''}"
					/>
				</a>
				{#if group.active}
					{#each group.items as item (item.label)}
						<a
							class="{rowClass(item.active)} h-8 pl-9!"
							aria-current={item.active ? "page" : undefined}
							href={item.href}
						>
							{item.label}
						</a>
					{/each}
				{/if}
			{/each}
		</div>
	</nav>
	<div class="flex flex-col gap-1.5">
		{#if readOnly}
			<p
				class="text-text-subtle px-2.5 text-xs"
				title="This account can view but can't change anything."
			>
				Read-only
			</p>
		{/if}
		<ErrorBoundary compact>
			<AppVersion admin={can(permissions, "settings", "write")} />
		</ErrorBoundary>
		{#if nav.settings}
			<a
				class="{rowClass(nav.settings.active)} h-9"
				aria-current={nav.settings.active ? "page" : undefined}
				href={nav.settings.href}
			>
				<Settings
					class="size-4 shrink-0 {nav.settings.active
						? 'text-accent'
						: 'text-text-subtle'}"
				/>
				Settings
			</a>
		{/if}
		<ErrorBoundary compact>
			<ProfileMenu {uiMode} {user} />
		</ErrorBoundary>
	</div>
</aside>
