<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		/** A link or a button on the heading's line. */
		action?: Snippet;
		children: Snippet;
		class?: string;
		description?: string | Snippet;
		id?: string;
		/** Leaves out the frame, on a page that reads as one screen. */
		plain?: boolean;
		title: string;
	}

	const {
		action,
		children,
		class: className = "gap-5",
		description,
		id,
		plain = false,
		title,
	}: Props = $props();
</script>

<section
	class="flex min-w-0 flex-col {plain ? '' : 'section-card'} {className}"
	{id}
>
	<div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
		<div class="flex min-w-0 flex-col gap-1">
			<h2 class="section-title">{title}</h2>
			{#if typeof description === "string"}
				<p class="text-text-muted">{description}</p>
			{:else if description}
				<div class="text-text-muted">{@render description()}</div>
			{/if}
		</div>
		{@render action?.()}
	</div>
	{@render children()}
</section>
