<script lang="ts">
	import { Switch } from "@zedensix/ui/switch";

	interface Props {
		checked: boolean;
		helperText?: string;
		id: string;
		label: string;
		name: string;
		onCheckedChange?: (checked: boolean) => void;
	}

	let {
		id,
		label,
		helperText,
		name,
		onCheckedChange,
		checked = $bindable(false),
	}: Props = $props();
</script>

<div
	class="border-border flex items-center justify-between gap-6 border-b py-4"
	data-slot="switch-row"
>
	<label class="flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5" for={id}>
		<span class="text-text font-semibold">{label}</span>
		{#if helperText}
			<span class="text-text-subtle text-xs">{helperText}</span>
		{/if}
	</label>
	<Switch {id} {name} {onCheckedChange} bind:checked />
</div>
