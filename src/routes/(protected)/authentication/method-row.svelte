<script lang="ts">
	import type { Component, Snippet } from "svelte";

	import Mark from "#lib/components/mark.svelte";
	import type { BrandId } from "#lib/ui/brand-logos.js";

	interface Props {
		brand?: BrandId;
		/** The switch, status or button on the right. */
		children: Snippet;
		glyph?: Component<{ class?: string }>;
		hint: string;
		href?: string;
		name: string;
	}

	const { brand, children, glyph, hint, href, name }: Props = $props();
</script>

<li
	class="border-border flex flex-wrap items-center gap-x-3.5 gap-y-2 border-b py-3.5"
>
	<Mark {brand} {glyph} {name} />
	<div class="flex min-w-0 flex-1 basis-40 flex-col">
		{#if href}
			<a class="text-text w-fit font-semibold hover:underline" {href}>{name}</a>
		{:else}
			<span class="text-text font-semibold">{name}</span>
		{/if}
		<span class="text-text-subtle text-xs wrap-anywhere">{hint}</span>
	</div>
	<div class="flex shrink-0 items-center justify-end gap-1">
		{@render children()}
	</div>
</li>
