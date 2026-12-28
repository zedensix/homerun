<script lang="ts">
	import type { Component } from "svelte";

	import BrandGlyph from "#lib/components/brand/glyph.svelte";
	import TemplateIcon from "#lib/components/template-icon.svelte";
	import { hasIconImage } from "#lib/service/icon.js";
	import type { BrandId } from "#lib/ui/brand-logos.js";

	interface Props {
		/** Just the glyph, filling its box: no tile behind it, for a line of text or a diagram card. */
		bare?: boolean;
		/** A product logo, when there is no icon image. */
		brand?: BrandId;
		class?: string;
		/** A service or template icon, drawn when it is an image. */
		icon?: string | null;
		/** A lucide icon, when the row has no logo. */
		glyph?: Component<{ class?: string }>;
		/** Its first letter stands in when there is neither. */
		name: string;
	}

	const {
		bare = false,
		brand,
		class: className = "size-9",
		glyph: Glyph,
		icon = null,
		name,
	}: Props = $props();
</script>

{#if hasIconImage(icon)}
	<TemplateIcon
		class="{className} {bare ? 'bg-transparent! p-0!' : 'p-2!'}"
		{icon}
	/>
{:else}
	<span
		class="text-text-muted flex shrink-0 items-center justify-center rounded-md font-bold {bare
			? ''
			: 'bg-surface-2'} {className}"
		aria-hidden="true"
	>
		{#if brand}
			<BrandGlyph {brand} class={bare ? "size-full" : "size-4.5"} />
		{:else if Glyph}
			<Glyph class={bare ? "size-full" : "size-4.5"} />
		{:else}
			{name.charAt(0).toUpperCase()}
		{/if}
	</span>
{/if}
