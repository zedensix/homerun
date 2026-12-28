<script lang="ts">
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import { FileText, Search, X } from "@lucide/svelte";
	import { Input } from "@zedensix/ui/input";
	import { type Component, onMount } from "svelte";

	import Mark from "#lib/components/mark.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { SEARCH_KIND_ICONS } from "#lib/components/search-kind-icons.js";
	import Skeleton from "#lib/components/skeleton.svelte";
	import { searchContent } from "#lib/remote/search.remote.js";
	import { title } from "#lib/store/title.js";
	import {
		filterPages,
		SEARCH_MAX_LENGTH,
		SEARCH_MIN_LENGTH,
		SEARCH_PAGES,
		type SearchGroup,
	} from "#lib/ui/search.js";

	const { data } = $props();

	const DEBOUNCE_MS = 250;

	let search = $state(page.url.searchParams.get("q") ?? "");
	let input = $state<HTMLInputElement | null>(null);
	let debounced = $state("");

	const term = $derived(search.trim());
	const pages = $derived(filterPages(SEARCH_PAGES, term, data.permissions));

	onMount(() => {
		title.set("Search");
		input?.focus();
	});

	$effect(() => {
		const q = term;
		const timer = setTimeout(() => {
			const url = new URL(page.url.href);
			if (q) {
				url.searchParams.set("q", q);
			} else {
				url.searchParams.delete("q");
			}
			if (url.search !== page.url.search) {
				void goto(url, { replace: true, reset: false });
			}
			debounced = q.slice(0, SEARCH_MAX_LENGTH);
		}, DEBOUNCE_MS);
		return () => clearTimeout(timer);
	});

	const contentPromise = $derived<Promise<SearchGroup[]> | null>(
		debounced.length >= SEARCH_MIN_LENGTH ? searchContent(debounced) : null,
	);

	const EMPTY = "text-text-muted py-10 text-center";
</script>

{#snippet row(
	href: string,
	name: string,
	detail: string | null | undefined,
	glyph: Component<{ class?: string }>,
)}
	<li>
		<a class="bleed-row flex items-center gap-3 py-3" {href}>
			<Mark {glyph} {name} />
			<span class="flex min-w-0 flex-1 flex-col">
				<span class="text-text truncate font-semibold">{name}</span>
				{#if detail}
					<span class="text-text-subtle truncate text-xs">{detail}</span>
				{/if}
			</span>
		</a>
	</li>
{/snippet}

<div class="page">
	<PageHeader title="Search" />

	<div class="relative">
		<Search
			class="text-text-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
		/>
		<Input
			bind:ref={input}
			class="pr-10 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
			aria-label="Search"
			autocomplete="off"
			enterkeyhint="search"
			maxlength={SEARCH_MAX_LENGTH}
			placeholder="Pages, services, stacks, templates…"
			type="search"
			bind:value={search}
		/>
		{#if search}
			<button
				class="text-text-muted absolute top-1/2 right-1 flex size-8 -translate-y-1/2 items-center justify-center"
				aria-label="Clear"
				onclick={() => {
					search = "";
					input?.focus();
				}}
				type="button"
			>
				<X class="size-4" />
			</button>
		{/if}
	</div>

	{#if pages.length > 0}
		<PageSection class="gap-2" title="Pages">
			<ul>
				{#each pages.slice(0, term ? 8 : pages.length) as p (p.href)}
					{@render row(p.href, p.label, p.section, FileText)}
				{/each}
			</ul>
		</PageSection>
	{/if}

	{#if contentPromise}
		{#await contentPromise}
			<div class="flex flex-col gap-2">
				<Skeleton class="h-14" />
				<Skeleton class="h-14" />
				<Skeleton class="h-14" />
			</div>
		{:then groups}
			{#each groups as group (group.kind)}
				<PageSection class="gap-2" title={group.heading}>
					<ul>
						{#each group.results as result (result.id)}
							{@render row(
								result.href,
								result.label,
								result.detail,
								SEARCH_KIND_ICONS[group.kind],
							)}
						{/each}
					</ul>
				</PageSection>
			{/each}
			{#if groups.length === 0 && pages.length === 0}
				<p class={EMPTY}>No results for “{term}”.</p>
			{/if}
		{:catch}
			<p class="text-bad py-6 text-center">Search failed. Try again.</p>
		{/await}
	{:else if term && pages.length === 0}
		<p class={EMPTY}>No pages match “{term}”.</p>
	{/if}
</div>
