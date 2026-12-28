<script lang="ts">
	import type { Component, Snippet } from "svelte";

	const {
		children,
		icon: Icon,
		subtitle,
		title,
	}: {
		children?: Snippet;
		icon: Component<{ class?: string }>;
		subtitle?: string;
		title: string;
	} = $props();
</script>

<div
	class="border-border flex flex-col items-center justify-center rounded-xl border px-6 py-16 text-center"
	data-slot="empty-state"
>
	<Icon class="text-text-subtle mb-3 size-6" />
	<p class="text-text font-semibold">{title}</p>
	{#if subtitle}
		<p class="text-text-muted mt-0.5">{subtitle}</p>
	{/if}
	{#if children}
		<div class="mt-5 flex flex-wrap justify-center gap-2">
			{@render children()}
		</div>
	{/if}
</div>
