<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		/** The one button on the heading's line. */
		action?: Snippet;
		description?: string | Snippet;
		title: string;
	}

	const { action, description, title }: Props = $props();
</script>

<div class="flex flex-col gap-1">
	<div class="flex min-h-9 flex-wrap items-center justify-between gap-3">
		<h2 class="section-title">{title}</h2>
		{@render action?.()}
	</div>
	{#if typeof description === "string"}
		<p class="text-text-muted">{description}</p>
	{:else if description}
		<div class="text-text-muted">{@render description()}</div>
	{/if}
</div>
