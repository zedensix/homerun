<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		children: Snippet;
		class?: string;
		error?: string | null;
		/** The control's id. */
		for: string;
		hint?: string | Snippet;
		label: string;
		/** Marks a field people can leave empty. */
		optional?: boolean;
	}

	const {
		children,
		class: className = "",
		error,
		for: control,
		hint,
		label,
		optional = false,
	}: Props = $props();
</script>

<div class="flex min-w-0 flex-col gap-1.5 {className}">
	<label class="text-text font-semibold" for={control}
		>{label}{#if optional}<span class="text-text-subtle ml-1 font-medium"
				>(optional)</span
			>{/if}</label
	>
	{@render children()}
	{#if error}
		<p class="text-bad text-xs">{error}</p>
	{/if}
	{#if typeof hint === "string"}
		<p class="text-text-subtle text-xs">{hint}</p>
	{:else if hint}
		<div class="text-text-subtle text-xs">{@render hint()}</div>
	{/if}
</div>
