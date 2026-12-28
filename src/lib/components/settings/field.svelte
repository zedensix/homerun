<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		children: Snippet;
		class?: string;
		error?: string;
		for: string;
		hint?: string | Snippet;
		/** What a setup check found wrong with this field. */
		issue?: string;
		label: string;
	}

	const {
		children,
		class: className = "",
		error,
		for: id,
		hint,
		issue,
		label,
	}: Props = $props();
</script>

<div
	class="flex min-w-0 flex-col gap-1.5 {issue
		? '[&_input]:border-warn'
		: ''} {className}"
>
	<label class="text-text font-semibold" for={id}>{label}</label>
	{@render children()}
	{#if typeof hint === "string"}
		<span class="text-text-subtle text-xs">{hint}</span>
	{:else if hint}
		<div class="text-text-subtle text-xs">{@render hint()}</div>
	{/if}
	{#if issue}<span class="text-warn text-xs">{issue}</span>{/if}
	{#if error}<span class="text-bad text-xs">{error}</span>{/if}
</div>
