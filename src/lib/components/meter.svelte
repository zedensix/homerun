<script lang="ts">
	interface Props {
		label: string;
		percent: number;
		value: string;
	}

	const { label, percent, value }: Props = $props();
</script>

<div class="flex flex-col gap-2">
	<div class="flex justify-between gap-3">
		<span class="font-semibold">{label}</span>
		<span class="text-text-muted">{value}</span>
	</div>
	<div
		class="bg-surface-3 h-1.5 overflow-hidden rounded-full"
		aria-label="{label} {value}"
		role="img"
	>
		<div
			class="h-full rounded-full {percent >= 90 ? 'bg-bad' : 'bg-text-muted'}"
			style:width="{Math.min(100, Math.max(0, percent))}%"
		></div>
	</div>
</div>
