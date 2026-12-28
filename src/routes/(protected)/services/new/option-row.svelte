<script lang="ts">
	import { ChevronDown, ChevronRight } from "@lucide/svelte";
	import type { Component, Snippet } from "svelte";
	import type { SvelteSet } from "svelte/reactivity";

	interface Props {
		children: Snippet;
		icon: Component<{ class?: string }>;
		id: string;
		label: string;
		/** The rows unfolded right now, by id. */
		opened: SvelteSet<string>;
		summary: string;
		/** The summary asks for something the default can't answer. */
		warning?: boolean;
	}

	const {
		children,
		icon: Icon,
		id,
		label,
		opened,
		summary,
		warning = false,
	}: Props = $props();

	const open = $derived(opened.has(id));
	const Chevron = $derived(open ? ChevronDown : ChevronRight);
</script>

<li class="border-border border-b" data-option={id}>
	<button
		class="group text-text flex h-14 w-full items-center gap-3.5 text-left"
		aria-controls="option-{id}"
		aria-expanded={open}
		onclick={() => {
			if (!opened.delete(id)) {
				opened.add(id);
			}
		}}
		type="button"
	>
		<Icon class="text-text-muted size-4.5 shrink-0" />
		<span class="flex-1 font-bold group-hover:underline">{label}</span>
		<span class="min-w-0 truncate {warning ? 'text-warn' : 'text-text-muted'}"
			>{summary}</span
		>
		<Chevron class="text-text-subtle size-4 shrink-0" />
	</button>
	<div
		id="option-{id}"
		class={["flex flex-col gap-5 pt-2 pb-6", { hidden: !open }]}
	>
		{@render children()}
	</div>
</li>
