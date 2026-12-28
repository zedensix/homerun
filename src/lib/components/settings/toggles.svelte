<script lang="ts">
	import type { Snippet } from "svelte";

	const { children }: { children: Snippet } = $props();
</script>

<div class="border-border divide-border divide-y border-y">
	{@render children()}
</div>
