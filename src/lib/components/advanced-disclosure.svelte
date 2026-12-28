<script lang="ts">
	import { ChevronRight } from "@lucide/svelte";
	import type { Snippet } from "svelte";

	interface Props {
		children: Snippet;
		collapsible?: boolean;
		description?: string;
		label?: string;
		open?: boolean;
	}

	let {
		children,
		collapsible = true,
		description,
		label = "Advanced",
		open = $bindable(false),
	}: Props = $props();
</script>

{#if collapsible}
	<div class="border-border border-y">
		<button
			class="flex w-full items-center gap-2.5 py-4 text-left"
			aria-expanded={open}
			onclick={() => {
				open = !open;
			}}
			type="button"
		>
			<ChevronRight
				class="text-text-subtle size-4 shrink-0 {open ? 'rotate-90' : ''}"
			/>
			<span class="text-text shrink-0 font-semibold">{label}</span>
			{#if description}
				<span class="text-text-subtle truncate text-xs">{description}</span>
			{/if}
		</button>
		<div class={["flex flex-col gap-6 pb-6", { hidden: !open }]}>
			{@render children()}
		</div>
	</div>
{:else}
	{@render children()}
{/if}
