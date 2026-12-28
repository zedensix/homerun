<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		/** The button, on the right. */
		children: Snippet;
		description?: string | Snippet;
		title: string;
	}

	const { children, description, title }: Props = $props();
</script>

<div
	class="border-border flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b py-4"
>
	<div class="flex min-w-0 flex-[1_1_18rem] flex-col gap-0.5">
		<p class="text-text font-semibold">{title}</p>
		{#if typeof description === "string"}
			<p class="text-text-subtle text-xs">{description}</p>
		{:else if description}
			<div class="text-text-subtle text-xs">{@render description()}</div>
		{/if}
	</div>
	<div class="flex shrink-0 flex-wrap items-center gap-2">
		{@render children()}
	</div>
</div>
