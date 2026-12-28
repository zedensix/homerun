<script lang="ts">
	import Segmented from "#lib/components/segmented.svelte";

	interface Props {
		hint: string;
		label: string;
		name: string;
		options: { id: string; label: string }[];
		value: string;
	}

	let { hint, label, name, options, value = $bindable() }: Props = $props();
</script>

<div class="flex min-w-0 flex-col gap-1.5">
	<span class="text-text font-semibold">{label}</span>
	<input {name} type="hidden" {value} />
	<Segmented
		active={value}
		{label}
		onSelect={(id) => {
			value = id;
		}}
		segments={options}
	/>
	<span class="text-text-subtle text-xs">{hint}</span>
</div>
