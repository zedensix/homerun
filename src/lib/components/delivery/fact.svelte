<script lang="ts">
	import type { Snippet } from "svelte";

	const { children, label }: { children: Snippet; label: string } = $props();
</script>

<div
	class="border-border flex min-h-11 items-center justify-between gap-6 border-b py-2"
>
	<dt class="text-text-muted shrink-0">{label}</dt>
	<dd class="text-text min-w-0 text-right font-semibold wrap-anywhere">
		{@render children()}
	</dd>
</div>
