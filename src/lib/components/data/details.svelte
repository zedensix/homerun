<script lang="ts" module>
	export interface Detail {
		label: string;
		mono?: boolean;
		value: string;
	}
</script>

<script lang="ts">
	const { items }: { items: Detail[] } = $props();
</script>

<dl class="grid gap-x-12 sm:grid-cols-2">
	{#each items as item (item.label)}
		<div
			class="border-border flex items-baseline justify-between gap-6 border-b py-3"
		>
			<dt class="text-text-muted shrink-0">{item.label}</dt>
			<dd
				class="text-text min-w-0 text-right font-medium wrap-anywhere {item.mono
					? 'font-mono text-xs'
					: ''}"
			>
				{item.value}
			</dd>
		</div>
	{/each}
</dl>
