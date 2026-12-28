<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		/** The muted second line. */
		detail?: string | Snippet | null;
		href?: string;
		/** A 36px tile before the text, usually `mark.svelte`. */
		mark?: Snippet;
		name: string;
	}

	const { detail, href, mark, name }: Props = $props();
</script>

{#snippet body()}
	{@render mark?.()}
	<span class="flex min-w-0 flex-col">
		<span class="text-text font-semibold wrap-anywhere">{name}</span>
		{#if typeof detail === "string"}
			<span class="text-text-subtle text-xs wrap-anywhere">{detail}</span>
		{:else if detail}
			<span class="text-text-subtle text-xs wrap-anywhere"
				>{@render detail()}</span
			>
		{/if}
	</span>
{/snippet}

{#if href}
	<a class="flex min-w-0 items-center gap-3" {href}>{@render body()}</a>
{:else}
	<span class="flex min-w-0 items-center gap-3">{@render body()}</span>
{/if}
