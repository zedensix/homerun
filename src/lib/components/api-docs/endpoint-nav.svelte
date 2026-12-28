<script lang="ts">
	import { ChevronDown, ChevronRight, Search } from "@lucide/svelte";
	import { Input } from "@zedensix/ui/input";
	import { SvelteSet } from "svelte/reactivity";

	import type { EndpointGroup } from "#lib/openapi/reference.js";

	const { active, groups }: { active: string; groups: EndpointGroup[] } =
		$props();

	let query = $state("");
	const activeGroup = $derived(
		groups.find((group) =>
			group.endpoints.some((endpoint) => endpoint.id === active),
		)?.name,
	);
	const toggled = new SvelteSet<string>();

	const shown = $derived.by(() => {
		const wanted = query.trim().toLowerCase();
		if (!wanted) {
			return groups;
		}
		return groups
			.map((group) => ({
				...group,
				endpoints: group.name.toLowerCase().includes(wanted)
					? group.endpoints
					: group.endpoints.filter((endpoint) =>
							`${endpoint.method} ${endpoint.path} ${endpoint.title}`
								.toLowerCase()
								.includes(wanted),
						),
			}))
			.filter((group) => group.endpoints.length > 0);
	});

	function isOpen(name: string): boolean {
		return query.trim() !== "" || (name === activeGroup) !== toggled.has(name);
	}

	function toggle(name: string) {
		if (!toggled.delete(name)) {
			toggled.add(name);
		}
	}
</script>

<div class="flex flex-[1_0_18.75rem] flex-col gap-3.5">
	<div class="relative">
		<Search
			class="text-text-subtle pointer-events-none absolute top-2.5 left-3 size-4"
		/>
		<Input
			class="pl-9.5"
			aria-label="Find an endpoint"
			placeholder="Find an endpoint"
			type="search"
			bind:value={query}
		/>
	</div>
	<nav
		class="flex flex-col gap-0.5 max-md:max-h-80 max-md:overflow-y-auto"
		aria-label="Endpoints"
	>
		{#each shown as group (group.name)}
			{const open = $derived(isOpen(group.name))}
			<button
				class="hover:bg-surface-2 flex h-9 w-full shrink-0 items-center gap-2.5 rounded-md px-2.5 text-left font-semibold {open
					? 'text-text'
					: 'text-text-muted'}"
				aria-expanded={open}
				onclick={() => toggle(group.name)}
				type="button"
			>
				<span class="flex-1">{group.name}</span>
				{#if open}
					<ChevronDown class="text-text-subtle size-4" />
				{:else}
					<ChevronRight class="text-text-subtle size-4" />
				{/if}
			</button>
			{#if open}
				{#each group.endpoints as endpoint (endpoint.id)}
					<a
						class="hover:bg-surface-2 flex min-h-8 w-full items-center gap-2 rounded-md px-2.5 py-1 font-mono {endpoint.id ===
						active
							? 'bg-surface-2 text-text'
							: 'text-text-muted'}"
						aria-current={endpoint.id === active ? "page" : undefined}
						data-sveltekit-reset="false"
						href={`?${new URLSearchParams({ endpoint: endpoint.id })}`}
						title={endpoint.title}
					>
						<span
							class="w-13 shrink-0 text-xs {endpoint.method === 'DELETE'
								? 'text-bad'
								: 'text-text-subtle'}">{endpoint.method}</span
						>
						<span class="min-w-0 text-[0.8125rem] wrap-anywhere"
							>{endpoint.path}</span
						>
					</a>
				{/each}
			{/if}
		{:else}
			<p class="text-text-muted px-2.5 py-2">
				Nothing matches. Try another word.
			</p>
		{/each}
	</nav>
</div>
