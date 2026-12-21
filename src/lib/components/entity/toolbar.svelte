<script lang="ts" module>
	import type { Component } from "svelte";

	export interface FilterOption {
		count?: number;
		icon?: Component;
		label: string;
		value: string;
	}

	export interface FilterGroup {
		icon?: Component;
		key: string;
		label: string;
		options: FilterOption[];
	}
</script>

<script lang="ts">
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import { ArrowDownUp, Check, ListFilter, Search, X } from "@lucide/svelte";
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

	import type { SortOption } from "#lib/list/sorts.js";

	interface Props {
		filters?: FilterGroup[];
		pageParams?: string[];
		placeholder?: string;
		sorts?: SortOption[];
		trailing?: Snippet;
	}

	const {
		filters = [],
		pageParams = ["page"],
		placeholder = "Search…",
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

<div class="mb-6 flex flex-wrap items-center gap-3">
	<div class="relative min-w-52 flex-1">
		<Search
			class="text-text-subtle absolute top-1/2 left-3 size-4 -translate-y-1/2"
		/>
		<input
			class="panel text-text placeholder:text-text-subtle focus:border-accent w-full rounded-lg py-2 pr-3 pl-9 text-sm focus:ring-3 focus:ring-ring/50 focus:outline-none"
			oninput={(e) => onSearchInput(e.currentTarget.value)}
			{placeholder}
			type="search"
			value={draft}
		/>
	</div>
	{#if sorts.length > 0}
		<SelectRoot onValueChange={setSort} type="single" value={currentSort}>
			<SelectTrigger class="w-48" aria-label="Sort">
				<ArrowDownUp
					class="mr-1.5 inline size-4 align-text-bottom"
				/>{sortLabel}
			</SelectTrigger>
			<SelectContent>
				<SelectItem label="Default order" value="" />
				{#each sorts as option (option.value)}
					<SelectItem label={option.label} value={option.value} />
				{/each}
			</SelectContent>
		</SelectRoot>
	{/if}
	{#if usableFilters.length > 0}
		<Button onclick={openFilters} variant="outline">
			<ListFilter class="size-4" />
			Filters
			{#if activeCount > 0}
				<span class="bg-ink text-ink-foreground rounded-full px-1.5 text-xs">
					{activeCount}
				</span>
			{/if}
		</Button>
	{/if}
	{#if trailing}
		{@render trailing()}
	{/if}
</div>

<Drawer bind:open={filtersOpen} direction="right">
	<DrawerContent class="flex flex-col">
		<DrawerHeader
			class="border-border flex-row items-center gap-3 border-b px-5 py-4"
		>
			<span
				class="bg-accent-light text-accent flex size-8 shrink-0 items-center justify-center rounded-lg"
			>
				<ListFilter class="size-4" />
			</span>
			<div class="min-w-0 flex-1">
				<DrawerTitle class="text-text text-base">Filters</DrawerTitle>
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
			{#each usableFilters as group (group.key)}
				{const GroupIcon = $derived(group.icon)}
				<section>
					<h3 class="eyebrow mb-2.5 flex items-center gap-1.5">
						{#if GroupIcon}<GroupIcon class="size-3.5" />{/if}
						{group.label}
					</h3>
					<ul class="flex flex-col gap-1">
						{#each group.options as option (option.value)}
							{const isOn = $derived(
								(pending[group.key] ?? []).includes(option.value),
							)}
							{const OptionIcon = $derived(option.icon)}
							<li>
								<button
									class="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors {isOn
										? 'bg-accent-light text-text ring-accent/30 font-medium ring-1'
										: 'text-text hover:bg-surface-2'}"
									aria-pressed={isOn}
									onclick={() => toggle(group.key, option.value)}
									type="button"
								>
									{#if OptionIcon}
										<span
											class="flex size-7 shrink-0 items-center justify-center rounded-md {isOn
												? 'bg-accent text-white'
												: 'bg-surface-2 text-text-muted'}"
										>
											<OptionIcon class="size-3.5" />
										</span>
									{/if}
									<span class="min-w-0 flex-1 truncate capitalize"
										>{option.label}</span
									>
									{#if option.count !== undefined}
										<span
											class="text-text-muted bg-surface-2 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums"
										>
											{option.count}
										</span>
									{/if}
									<span
										class="flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors {isOn
											? 'border-accent bg-accent text-white'
											: 'border-text-subtle/60'}"
									>
										{#if isOn}<Check class="size-3" />{/if}
									</span>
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
			<Button onclick={applyFilters} size="sm">
				<Check class="size-4" />
				Apply
			</Button>
		</div>
	</DrawerContent>
</Drawer>
