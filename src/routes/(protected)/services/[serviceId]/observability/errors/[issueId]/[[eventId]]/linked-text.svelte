<script lang="ts">
	import { linkify } from "#lib/error-tracking/display.js";

	const { text }: { text: string } = $props();
</script>

{#each linkify(text) as part, i (i)}
	{#if part.href}
		<a
			class="text-accent hover:underline"
			href={part.href}
			rel="noopener noreferrer"
			target="_blank">{part.text}</a
		>
	{:else}{part.text}{/if}
{/each}
