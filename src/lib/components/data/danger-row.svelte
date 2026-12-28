<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		/** The button. */
		children: Snippet;
		description?: string;
		title: string;
	}

	const { children, description, title }: Props = $props();
</script>

<div
	class="border-border flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b py-4 first:border-t"
>
	<div class="flex min-w-0 flex-col gap-0.5">
		<span class="text-text font-semibold">{title}</span>
		{#if description}
			<span class="text-text-subtle text-xs">{description}</span>
		{/if}
	</div>
	{@render children()}
</div>
