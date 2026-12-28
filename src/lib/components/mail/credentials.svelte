<script lang="ts">
	import CopyButton from "#lib/components/copy/button.svelte";

	interface Props {
		items: { copy?: boolean; label: string; value: string }[];
	}

	const { items }: Props = $props();
</script>

<dl class="border-border divide-border divide-y border-y">
	{#each items as item (item.label)}
		<div class="flex min-h-12 items-center gap-4 py-2">
			<dt class="text-text-muted w-40 shrink-0 max-sm:w-28">{item.label}</dt>
			<dd class="text-text min-w-0 flex-1 font-medium wrap-anywhere">
				{item.value}
			</dd>
			{#if item.copy}<CopyButton label={item.label} value={item.value} />{/if}
		</div>
	{/each}
</dl>
