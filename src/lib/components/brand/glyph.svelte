<script lang="ts">
	import { BRAND_LOGOS, type BrandId } from "#lib/ui/brand-logos.js";

	const {
		brand,
		class: className = "size-4.5",
	}: { brand: BrandId; class?: string } = $props();

	const logo = $derived(BRAND_LOGOS[brand]);
</script>

<svg
	class="text-text shrink-0 fill-(--brand) dark:fill-(--brand-dark) {className}"
	aria-hidden="true"
	style:--brand={logo.color ?? "currentColor"}
	style:--brand-dark={logo.dark ?? "currentColor"}
	viewBox="0 0 24 24"
>
	<path d={logo.path} />
</svg>
