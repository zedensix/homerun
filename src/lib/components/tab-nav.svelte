<script lang="ts">
	import { page } from "$app/state";
	import { type Component, type Snippet, untrack } from "svelte";

	import ErrorBoundary from "#lib/components/error/boundary.svelte";
	import { useSubNav } from "#lib/ui/sub-nav.svelte.js";

	export interface NavTab {
		/** Rendered as a real link when set (route tabs); otherwise a button firing onSelect (in-page section tabs). */
		href?: string;
		icon?: Component<{ class?: string }>;
		id: string;
		label: string;
		/** Small amber dot next to the label : a field on this tab needs attention (e.g. Settings' setup-issue highlight) even while it's not the active tab. */
		hasWarning?: boolean;
	}

	const {
		active,
		children,
		class: className = "",
		onSelect,
		tabs,
	}: {
		active: string;
		children?: Snippet;
		class?: string;
		onSelect?: (id: string) => void;
		tabs: NavTab[];
	} = $props();

	const subNav = useSubNav();
	const owner = {};
	const beside = $derived(
		subNav !== undefined && page.data.preferences?.tabLayout === "vertical",
	);

	if (subNav && untrack(() => beside)) {
		subNav.current = untrack(() => ({ active, onSelect, owner, tabs }));
	}

	$effect.pre(() => {
		if (!subNav) {
			return;
		}
		if (beside) {
			subNav.current = { active, onSelect, owner, tabs };
		} else if (subNav.current?.owner === owner) {
			subNav.current = null;
		}
		return () => {
			if (subNav.current?.owner === owner) {
				subNav.current = null;
			}
		};
	});

	let strip = $state<HTMLDivElement>();

	$effect(() => {
		const current =
			active && strip?.querySelector<HTMLElement>("[data-active]");
		if (
			strip &&
			current &&
			(current.offsetLeft < strip.scrollLeft ||
				current.offsetLeft + current.offsetWidth >
					strip.scrollLeft + strip.clientWidth)
		) {
			strip.scrollLeft =
				current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2;
		}
	});

	/** One tab's classes: the active one is underlined in the accent. */
	function tabClass(current: boolean): string {
		return `flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap ${
			current
				? "text-text font-bold shadow-[inset_0_-2px_0_var(--color-accent)]"
				: "text-text-muted hover:text-text font-medium"
		}`;
	}
</script>

{#snippet content(tab: NavTab)}
	{#if tab.icon}
		<tab.icon
			class="size-4 shrink-0 max-md:hidden {tab.id === active
				? 'text-accent'
				: ''}"
		/>
	{/if}
	{tab.label}
	{#if tab.hasWarning}
		<span class="bg-warn size-1.5 shrink-0 rounded-full" title="Needs attention"
		></span>
	{/if}
{/snippet}

<div
	bind:this={strip}
	class="border-border flex gap-7 overflow-x-auto overflow-y-hidden border-b scrollbar-none {beside
		? 'md:hidden'
		: ''} {className}"
	data-slot="tab-nav"
>
	{#each tabs as tab (tab.id)}
		{const current = $derived(tab.id === active)}
		{#if tab.href}
			<a
				class={tabClass(current)}
				aria-current={current ? "page" : undefined}
				data-active={current || undefined}
				href={tab.href}
			>
				{@render content(tab)}
			</a>
		{:else}
			<button
				class={tabClass(current)}
				data-active={current || undefined}
				onclick={() => onSelect?.(tab.id)}
				type="button"
			>
				{@render content(tab)}
			</button>
		{/if}
	{/each}
</div>

{#if children}
	<ErrorBoundary title="This tab hit an error while rendering.">
		{@render children()}
	</ErrorBoundary>
{/if}
