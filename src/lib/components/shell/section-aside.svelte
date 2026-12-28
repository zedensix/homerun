<script lang="ts">
	import type { SubNavEntry } from "#lib/ui/sub-nav.svelte.js";

	const { entry }: { entry: SubNavEntry } = $props();
</script>

<aside
	class="hidden w-56 shrink-0 flex-col px-4 py-5 md:order-2 md:flex"
	aria-label="Sections"
	data-slot="app-sidebar"
>
	<nav class="flex flex-1 flex-col gap-0.5 overflow-y-auto">
		{#each entry.tabs as tab (tab.id)}
			{const active = $derived(tab.id === entry.active)}
			{const itemClass = $derived(
				`flex h-9 w-full shrink-0 items-center gap-2 rounded-md px-2.5 text-left ${active ? "bg-surface-2 text-text font-semibold" : "text-text-muted hover:bg-surface-2 font-medium"}`,
			)}
			{#snippet body()}
				{#if tab.icon}
					<tab.icon class="size-4 shrink-0 {active ? 'text-accent' : ''}" />
				{/if}
				<span class="truncate">{tab.label}</span>
				{#if tab.hasWarning}<span
						class="bg-warn ml-auto size-1.5 shrink-0 rounded-full"
						title="Needs attention"
					></span>{/if}
			{/snippet}
			{#if tab.href}
				<a
					class={itemClass}
					aria-current={active ? "page" : undefined}
					href={tab.href}>{@render body()}</a
				>
			{:else}
				<button
					class={itemClass}
					onclick={() => entry.onSelect?.(tab.id)}
					type="button">{@render body()}</button
				>
			{/if}
		{/each}
	</nav>
</aside>
