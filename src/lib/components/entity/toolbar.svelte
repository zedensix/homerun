<script lang="ts" module>
	import type { Component } from "svelte";

	export interface FilterOption {
		count?: number;
		icon?: Component;
		label: string;
		value: string;
	}

	/** The one filter worth a click, shown as a segmented control: a comma-separated URL value per option, empty for all. */
	export interface QuickFilter {
		key: string;
		label: string;
		options: { count?: number; label: string; value: string }[];
	}

	export interface FilterGroup {
		key: string;
		label: string;
		options: FilterOption[];
	}
</script>

<script lang="ts">
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import { Check, ListFilter, Search, X } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import {
		Drawer,
		DrawerContent,
		DrawerHeader,
		DrawerTitle,
	} from "@zedensix/ui/drawer";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import type { Snippet } from "svelte";

	import Segmented from "#lib/components/segmented.svelte";
	import type { SortOption } from "#lib/list/sorts.js";

	interface Props {
		filters?: FilterGroup[];
		pageParams?: string[];
		placeholder?: string;
		quick?: QuickFilter;
		/** Turned off where the list has nothing to search. */
		searchable?: boolean;
		sorts?: SortOption[];
		/** Pushed to the right edge: a view switch. */
		trailing?: Snippet;
	}

	const {
		filters = [],
		pageParams = ["page"],
		placeholder = "Search",
		quick,
		searchable = true,
		sorts = [],
		trailing,
	}: Props = $props();

	const currentSort = $derived(page.url.searchParams.get("sort") ?? "");
	const sortLabel = $derived(
		sorts.find((option) => option.value === currentSort)?.label ??
			"Default order",
	);

	function setSort(value: string) {
		apply((params) => {
			if (value) {
				params.set("sort", value);
			} else {
				params.delete("sort");
			}
		});
	}

	const usableFilters = $derived(filters.filter((f) => f.options.length > 0));

	const currentQuery = $derived(page.url.searchParams.get("q") ?? "");

	const selected = $derived(
		Object.fromEntries(
			usableFilters.map((group) => [
				group.key,
				(page.url.searchParams.get(group.key) ?? "")
					.split(",")
					.map((v) => v.trim())
					.filter(Boolean),
			]),
		),
	);

	const activeCount = $derived(
		Object.values(selected).reduce((total, values) => total + values.length, 0),
	);

	const quickValue = $derived(
		quick
			? (page.url.searchParams.get(quick.key) ?? "")
					.split(",")
					.filter(Boolean)
					.toSorted()
					.join(",")
			: "",
	);

	/** This page's URL with the quick filter set to `value`, back on page 1. */
	function quickHref(value: string): string {
		const params = new URLSearchParams(page.url.search);
		if (quick) {
			if (value) {
				params.set(quick.key, value);
			} else {
				params.delete(quick.key);
			}
		}
		for (const pageParam of pageParams) {
			params.delete(pageParam);
		}
		const query = params.toString();
		return `${page.url.pathname}${query ? `?${query}` : ""}`;
	}

	let filtersOpen = $state(false);
	let draft = $state("");
	let debounce: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		draft = currentQuery;
	});

	function apply(mutate: (params: URLSearchParams) => void) {
		const params = new URLSearchParams(page.url.search);
		mutate(params);
		for (const pageParam of pageParams) {
			params.delete(pageParam);
		}
		const query = params.toString();
		void goto(`${page.url.pathname}${query ? `?${query}` : ""}`, {
			replace: true,
			reset: false,
		});
	}

	function onSearchInput(value: string) {
		draft = value;
		clearTimeout(debounce);
		debounce = setTimeout(() => {
			apply((params) => {
				if (value.trim()) {
					params.set("q", value.trim());
				} else {
					params.delete("q");
				}
			});
		}, 300);
	}

	let pending = $state<Record<string, string[]>>({});

	const pendingCount = $derived(
		Object.values(pending).reduce((total, values) => total + values.length, 0),
	);

	function openFilters() {
		pending = Object.fromEntries(
			Object.entries(selected).map(([key, values]) => [key, [...values]]),
		);
		filtersOpen = true;
	}

	function toggle(groupKey: string, value: string) {
		const current = pending[groupKey] ?? [];
		pending[groupKey] = current.includes(value)
			? current.filter((v) => v !== value)
			: [...current, value];
	}

	function applyFilters() {
		apply((params) => {
			for (const group of usableFilters) {
				const values = pending[group.key] ?? [];
				if (values.length > 0) {
					params.set(group.key, values.join(","));
				} else {
					params.delete(group.key);
				}
			}
		});
		filtersOpen = false;
	}
</script>

<div class="flex flex-wrap items-center gap-3" data-slot="toolbar">
	{#if searchable}
		<div class="relative flex-[0_1_17.5rem] max-md:flex-auto">
			<Search
				class="text-text-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
			/>
			<input
				class="border-border-light bg-surface text-text placeholder:text-text-subtle h-9 w-full rounded-md border pr-3 pl-9.5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
				aria-label={placeholder}
				oninput={(e) => onSearchInput(e.currentTarget.value)}
				{placeholder}
				type="search"
				value={draft}
			/>
		</div>
	{/if}
	{#if quick}
		<Segmented
			active={quickValue}
			label={quick.label}
			segments={quick.options.map(({ count, label, value }) => ({
				count,
				href: quickHref(value),
				id: value.split(",").toSorted().join(","),
				label,
			}))}
		/>
	{/if}
	{#if usableFilters.length > 0 || sorts.length > 0}
		<Button
			class="text-text-muted relative"
			aria-label="Filter and sort"
			onclick={openFilters}
			size="icon"
			title="Filter and sort"
			variant="ghost"
		>
			<ListFilter class="size-4" />
			{#if activeCount > 0 || currentSort}
				<span class="bg-accent absolute top-1.5 right-1.5 size-2 rounded-full"
				></span>
			{/if}
		</Button>
	{/if}
	{#if trailing}
		<div class="flex items-center gap-2 md:ml-auto">{@render trailing()}</div>
	{/if}
</div>

<Drawer bind:open={filtersOpen} direction="right">
	<DrawerContent class="flex flex-col">
		<DrawerHeader
			class="border-border flex-row items-center gap-3 border-b px-5 py-4"
		>
			<div class="min-w-0 flex-1">
				<DrawerTitle class="text-text text-lg font-bold"
					>Filter and sort</DrawerTitle
				>
				<p class="text-text-muted text-xs">
					{pendingCount === 0
						? "Nothing selected."
						: `${pendingCount} selected`}
				</p>
			</div>
			<Button
				aria-label="Close"
				onclick={() => {
					filtersOpen = false;
				}}
				size="icon-sm"
				variant="ghost"
			>
				<X class="size-4" />
			</Button>
		</DrawerHeader>
		<div class="flex-1 space-y-6 overflow-y-auto px-5 py-5">
			{#if sorts.length > 0}
				<section>
					<h3 class="mb-2 font-semibold">Sort by</h3>
					<SelectRoot onValueChange={setSort} type="single" value={currentSort}>
						<SelectTrigger class="w-full" aria-label="Sort">
							{sortLabel}
						</SelectTrigger>
						<SelectContent>
							<SelectItem label="Default order" value="" />
							{#each sorts as option (option.value)}
								<SelectItem label={option.label} value={option.value} />
							{/each}
						</SelectContent>
					</SelectRoot>
				</section>
			{/if}
			{#each usableFilters as group (group.key)}
				<section>
					<h3 class="mb-2 font-semibold">{group.label}</h3>
					<ul class="flex flex-col gap-0.5">
						{#each group.options as option (option.value)}
							{const isOn = $derived(
								(pending[group.key] ?? []).includes(option.value),
							)}
							{const OptionIcon = $derived(option.icon)}
							<li>
								<button
									class="hover:bg-surface-2 flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left font-medium {isOn
										? 'bg-surface-2 text-text'
										: 'text-text-muted'}"
									aria-pressed={isOn}
									onclick={() => toggle(group.key, option.value)}
									type="button"
								>
									{#if OptionIcon}
										<OptionIcon class="text-text-subtle size-4 shrink-0" />
									{/if}
									<span class="min-w-0 flex-1 truncate capitalize"
										>{option.label}</span
									>
									{#if option.count !== undefined}
										<span class="text-text-subtle">{option.count}</span>
									{/if}
									<Check
										class="text-accent size-4 shrink-0 {isOn
											? ''
											: 'invisible'}"
									/>
								</button>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>
		<div
			class="border-border flex items-center justify-between gap-2 border-t px-5 py-3"
		>
			<Button
				disabled={pendingCount === 0}
				onclick={() => {
					pending = {};
				}}
				size="sm"
				variant="ghost"
			>
				Clear all
			</Button>
			<Button onclick={applyFilters} size="sm">Apply</Button>
		</div>
	</DrawerContent>
</Drawer>
