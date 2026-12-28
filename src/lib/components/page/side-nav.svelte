<script lang="ts" module>
	import type { Component } from "svelte";

	export interface SideNavItem {
		href: string;
		icon: Component<{ class?: string }>;
		label: string;
		/** A field on that page needs attention. */
		warning?: boolean;
	}
</script>

<script lang="ts">
	import type { Snippet } from "svelte";

	import ErrorBoundary from "#lib/components/error/boundary.svelte";

	interface Props {
		active: string | undefined;
		children: Snippet;
		items: SideNavItem[];
		label: string;
	}

	const { active, children, items, label }: Props = $props();

	let strip = $state<HTMLElement>();

	$effect(() => {
		const current =
			active && strip?.querySelector<HTMLElement>("[aria-current]");
		if (strip && current) {
			strip.scrollLeft =
				current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
		}
	});
</script>

<div class="flex flex-col gap-6 lg:flex-row lg:gap-16">
	<nav
		class="flex shrink-0 gap-0.5 overflow-x-auto lg:w-47.5 lg:flex-col lg:overflow-visible"
		aria-label={label}
		data-slot="side-nav"
		bind:this={strip}
	>
		{#each items as item (item.href)}
			{const current = $derived(item.href === active)}
			<a
				class="flex h-9 shrink-0 items-center gap-2 rounded-md px-2.5 whitespace-nowrap {current
					? 'bg-surface-2 text-text font-semibold'
					: 'text-text-muted hover:bg-surface-2 font-medium'}"
				aria-current={current ? "page" : undefined}
				href={item.href}
			>
				<item.icon
					class="size-4 shrink-0 max-md:hidden {current ? 'text-accent' : ''}"
				/>
				{item.label}
				{#if item.warning}
					<span class="bg-warn size-1.5 rounded-full" title="Needs attention"
					></span>
				{/if}
			</a>
		{/each}
	</nav>
	<div class="flex min-w-0 flex-1 flex-col gap-7">
		<ErrorBoundary title="This section hit an error while rendering.">
			{@render children()}
		</ErrorBoundary>
	</div>
</div>
