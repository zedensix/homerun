<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		/** The button or control on the right. */
		children: Snippet;
		hint?: string | Snippet;
		label: string;
	}

	const { children, hint, label }: Props = $props();
</script>

<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
	<div class="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
		<span class="text-text font-semibold">{label}</span>
		{#if typeof hint === "string"}
			<span class="text-text-subtle text-xs">{hint}</span>
		{:else if hint}
			<div class="text-text-subtle text-xs">{@render hint()}</div>
		{/if}
	</div>
	{@render children()}
</div>
