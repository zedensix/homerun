<script lang="ts">
	import { page } from "$app/state";
	import type { Snippet } from "svelte";

	import ErrorBoundary from "#lib/components/error/boundary.svelte";
	import Segmented from "#lib/components/segmented.svelte";
	import { currentHref } from "#lib/ui/mode.js";

	export interface SectionLink {
		href: string;
		label: string;
	}

	const {
		children,
		label,
		sections,
	}: {
		children?: Snippet;
		label: string;
		sections: SectionLink[];
	} = $props();

	const active = $derived(
		currentHref(
			page.url.pathname,
			sections.map((section) => section.href),
		),
	);
</script>

<Segmented
	{active}
	{label}
	segments={sections.map((section) => ({ ...section, id: section.href }))}
/>

{#if children}
	<ErrorBoundary title="This section hit an error while rendering.">
		{@render children()}
	</ErrorBoundary>
{/if}
