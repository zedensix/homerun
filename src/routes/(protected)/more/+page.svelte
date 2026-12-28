<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { ChevronRight, UserRound } from "@lucide/svelte";
	import { onMount } from "svelte";
	import { slide } from "svelte/transition";

	import { can } from "#lib/auth/permissions.js";
	import AppVersion from "#lib/components/app-version.svelte";
	import ErrorBoundary from "#lib/components/error/boundary.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import { title } from "#lib/store/title.js";
	import { type NavEntry, sidebarNav } from "#lib/ui/nav.js";

	const { data } = $props();

	const ON_BAR = new Set(["Overview", "Services", "Deployments"]);

	let opened = $state<string | null>(null);

	const nav = $derived(
		sidebarNav(data.permissions, data.uiMode, page.url.pathname),
	);
	const links = $derived(nav.main.filter((item) => !ON_BAR.has(item.label)));

	onMount(() => title.set("More"));

	const rowClass =
		"border-border flex min-h-16 w-full items-center gap-3.5 border-b text-left";
</script>

{#snippet text(label: string, detail: string)}
	<span class="flex flex-1 flex-col">
		<span class="text-text font-semibold">{label}</span>
		<span class="text-text-subtle text-xs">{detail}</span>
	</span>
{/snippet}

{#snippet row(item: Pick<NavEntry, "description" | "href" | "icon" | "label">)}
	<li>
		<a class={rowClass} href={item.href}>
			<item.icon class="text-text-subtle size-5 shrink-0" />
			{@render text(item.label, item.description)}
			<ChevronRight class="text-text-subtle size-4 shrink-0" />
		</a>
	</li>
{/snippet}

<div class="page">
	<PageHeader title="More" />
	<ul>
		{#each links as item (item.label)}{@render row(item)}{/each}
		{#each nav.groups as group (group.label)}
			{const open = $derived(opened === group.label)}
			<li>
				<button
					class={rowClass}
					aria-expanded={open}
					onclick={() => (opened = open ? null : group.label)}
					type="button"
				>
					<group.icon class="text-text-subtle size-5 shrink-0" />
					{@render text(
						group.label,
						group.items.map((item) => item.label).join(", "),
					)}
					<ChevronRight
						class="text-text-subtle size-4 shrink-0 transition-transform {open
							? 'rotate-90'
							: ''}"
					/>
				</button>
				{#if open}
					<ul transition:slide={{ duration: 150 }}>
						{#each group.items as item (item.label)}
							<li>
								<a
									class="border-border flex h-13 items-center justify-between border-b pl-8.5 font-medium"
									href={item.href}
								>
									{item.label}
									<ChevronRight class="text-text-subtle size-4 shrink-0" />
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</li>
		{/each}
		{#if nav.settings}{@render row(nav.settings)}{/if}
		{@render row({
			description: data.user.email,
			href: resolve("profile"),
			icon: UserRound,
			label: data.user.name || "Your account",
		})}
	</ul>
	<ErrorBoundary compact>
		<AppVersion admin={can(data.permissions, "settings", "write")} />
	</ErrorBoundary>
</div>
