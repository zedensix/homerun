<script lang="ts">
	import { Switch } from "@zedensix/ui/switch";
	import type { Snippet } from "svelte";

	interface Props {
		checked: boolean;
		disabled?: boolean;
		hint?: string | Snippet;
		id: string;
		label: string;
		name?: string;
		onCheckedChange?: (checked: boolean) => void;
		value?: string;
	}

	let {
		checked = $bindable(false),
		disabled = false,
		hint,
		id,
		label,
		name,
		onCheckedChange,
		value,
	}: Props = $props();
</script>

<div class="flex items-center justify-between gap-6 py-5">
	<div class="flex min-w-0 flex-col gap-0.5">
		<label class="text-text font-semibold" for={id}>{label}</label>
		{#if typeof hint === "string"}
			<span class="text-text-subtle text-xs">{hint}</span>
		{:else if hint}
			<div class="text-text-subtle text-xs">{@render hint()}</div>
		{/if}
	</div>
	<Switch {disabled} {id} {name} {onCheckedChange} {value} bind:checked />
</div>
