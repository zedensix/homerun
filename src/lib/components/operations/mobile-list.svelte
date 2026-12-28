<script lang="ts" module>
	import type { StateLook } from "#lib/ui/state.js";

	export interface MobileItem {
		detail?: string | null;
		href?: string;
		id: string;
		name: string;
		/** A muted line under the state: when it happened. */
		note?: string | null;
		state?: StateLook | null;
	}
</script>

<script lang="ts">
	import { ChevronRight } from "@lucide/svelte";
	import type { Snippet } from "svelte";

	import State from "#lib/components/status/state.svelte";

	interface Props {
		items: MobileItem[];
		/** What sits at the right edge instead of a chevron: a row's menu or button. */
		trailing?: Snippet<[MobileItem]>;
	}

	const { items, trailing }: Props = $props();
</script>

{#snippet body(item: MobileItem)}
	<span class="flex min-w-0 flex-1 flex-col">
		<span class="text-text truncate font-semibold">{item.name}</span>
		{#if item.detail}
			<span class="text-text-subtle truncate text-xs">{item.detail}</span>
		{/if}
	</span>
	{#if item.state || item.note}
		<span class="flex shrink-0 flex-col items-end">
			{#if item.state}<State {...item.state} />{/if}
			{#if item.note}
				<span class="text-text-subtle text-xs">{item.note}</span>
			{/if}
		</span>
	{/if}
{/snippet}

<ul class="md:hidden">
	{#each items as item (item.id)}
		<li class="border-border flex items-center gap-2 border-b">
			{#if item.href}
				<a
					class="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5"
					href={item.href}
				>
					{@render body(item)}
					{#if !trailing}
						<ChevronRight class="text-text-subtle size-4 shrink-0" />
					{/if}
				</a>
			{:else}
				<div class="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5">
					{@render body(item)}
				</div>
			{/if}
			{@render trailing?.(item)}
		</li>
	{/each}
</ul>
