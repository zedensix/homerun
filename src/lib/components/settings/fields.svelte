<script lang="ts">
	import type { Snippet } from "svelte";

	const { children }: { children: Snippet } = $props();
</script>

<div
	class="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-6"
>
	{@render children()}
</div>
