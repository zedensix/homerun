<script lang="ts">
	import { Switch } from "@zedensix/ui/switch";
	import type { Snippet } from "svelte";

	interface Props {
		checked: boolean;
		class?: string;
		disabled?: boolean;
		hint?: string | Snippet;
		id: string;
		label: string;
		name?: string;
		onCheckedChange?: (checked: boolean) => void;
	}

	let {
		checked = $bindable(false),
		class: className = "border-b py-4",
		disabled = false,
		hint,
		id,
		label,
		name,
		onCheckedChange,
	}: Props = $props();
</script>

<div class="border-border flex items-center justify-between gap-6 {className}">
	<div class="flex min-w-0 flex-col gap-0.5">
		<label class="text-text font-semibold" for={id}>{label}</label>
		{#if typeof hint === "string"}
			<p class="text-text-subtle text-xs">{hint}</p>
		{:else if hint}
			<div class="text-text-subtle text-xs">{@render hint()}</div>
		{/if}
	</div>
	<Switch {disabled} {id} {name} {onCheckedChange} bind:checked />
</div>
