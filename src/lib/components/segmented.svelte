<script lang="ts" module>
	import type { Component } from "svelte";

	export interface Segment {
		count?: number;
		/** Rendered as a link when set, otherwise a button calling `onSelect`. */
		href?: string;
		icon?: Component<{ class?: string }>;
		id: string;
		label: string;
		warning?: boolean;
	}
</script>

<script lang="ts">
	interface Props {
		active: string | undefined;
		class?: string;
		label: string;
		onSelect?: (id: string) => void;
		segments: Segment[];
	}

	const {
		active,
		class: className = "",
		label,
		onSelect,
		segments,
	}: Props = $props();

	/** One segment's classes: the active one is filled, the others are muted text. */
	function segmentClass(current: boolean): string {
		return `flex h-full shrink-0 cursor-pointer items-center gap-2 rounded-sm px-3 text-sm font-semibold whitespace-nowrap ${
			current ? "bg-surface-3 text-text" : "text-text-muted hover:text-text"
		}`;
	}
</script>

{#snippet content(segment: Segment, current: boolean)}
	{#if segment.icon}
		<segment.icon
			class="size-3.5 shrink-0 {current ? '' : 'text-text-subtle'}"
		/>
	{/if}
	<span
		>{segment.label}{#if segment.count !== undefined}
			<span class="font-medium">{" "}{segment.count}</span>{/if}</span
	>
	{#if segment.warning}
		<span class="bg-warn size-1.5 rounded-full" title="Needs attention"></span>
	{/if}
{/snippet}

<div
	class="border-border-light flex h-9 w-fit max-w-full shrink-0 overflow-x-auto rounded-md border p-0.5 scrollbar-none {className}"
	aria-label={label}
	data-slot="segmented"
	role="group"
>
	{#each segments as segment (segment.id)}
		{const current = $derived(segment.id === active)}
		{#if segment.href}
			<a
				class={segmentClass(current)}
				aria-current={current ? "page" : undefined}
				data-sveltekit-reset="false"
				href={segment.href}
			>
				{@render content(segment, current)}
			</a>
		{:else}
			<button
				class={segmentClass(current)}
				aria-pressed={current}
				onclick={() => onSelect?.(segment.id)}
				type="button"
			>
				{@render content(segment, current)}
			</button>
		{/if}
	{/each}
</div>
