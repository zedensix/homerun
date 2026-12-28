<script lang="ts">
	import type { Snippet } from "svelte";

	import Breadcrumbs from "#lib/components/breadcrumbs.svelte";

	interface Props {
		/** Buttons on the right: at most one primary, last. */
		actions?: Snippet;
		/** What sits on the title's own line: a status, an environment picker. */
		aside?: Snippet;
		description?: string | Snippet;
		/** On a phone, gives the title its own line and the actions the full width: a page with a status and big buttons. */
		stacked?: boolean;
		title: string;
	}

	const {
		actions,
		aside,
		description,
		stacked = false,
		title,
	}: Props = $props();
</script>

<header
	class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 md:flex-nowrap"
	data-slot="page-header"
>
	<div
		class="flex min-w-0 flex-col gap-1 {stacked
			? 'max-md:w-full'
			: 'max-md:contents'}"
	>
		{#if stacked}
			<Breadcrumbs {title} />
		{:else}
			<div class="flex flex-col empty:hidden max-md:w-full">
				<Breadcrumbs {title} />
			</div>
		{/if}
		<div
			class="flex flex-wrap items-center gap-x-3.5 gap-y-1 {stacked
				? ''
				: 'max-md:min-h-11 max-md:flex-[1_1_min-content]'}"
		>
			<h1
				class="text-text min-w-0 text-[1.625rem] leading-9 font-bold tracking-[-0.02em] text-balance wrap-break-word md:text-2xl {stacked
					? 'max-md:w-full'
					: ''}"
			>
				{title}
			</h1>
			{@render aside?.()}
		</div>
		{#if typeof description === "string"}
			<p class="text-text-muted max-md:order-1 max-md:w-full">{description}</p>
		{:else if description}
			<div class="text-text-muted max-md:order-1 max-md:w-full">
				{@render description()}
			</div>
		{/if}
	</div>
	{#if actions}
		<div
			class="flex shrink-0 flex-wrap items-center gap-2 max-md:max-w-full {stacked
				? 'max-md:w-full'
				: ''}"
		>
			{@render actions()}
		</div>
	{/if}
</header>
