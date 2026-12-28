<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		children: Snippet;
		description: string;
		hidden: boolean;
		title: string;
	}

	const { children, description, hidden, title }: Props = $props();
</script>

<section class={["flex flex-col gap-6", { hidden }]}>
	<div class="flex flex-col gap-1">
		<h2 class="section-title">{title}</h2>
		<p class="text-text-muted">{description}</p>
	</div>
	{@render children()}
</section>
