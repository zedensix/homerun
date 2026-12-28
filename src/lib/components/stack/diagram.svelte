<script lang="ts">
	import { resolve } from "$app/paths";
	import { type Snippet, tick } from "svelte";

	import Mark from "#lib/components/mark.svelte";
	import StatusBadge from "#lib/components/status/badge.svelte";
	import { serviceBrand } from "#lib/service/engine.js";
	import {
		dependencyLayers,
		type GraphServiceInfo,
	} from "#lib/service/graph.js";
	import type { StackNode } from "#lib/service/stack-tree.js";
	import type { ContainerStatus } from "#lib/types.js";
	import { type Box, edgePaths } from "#lib/ui/diagram-edges.js";

	interface Props {
		deps: Record<string, string[]>;
		/** Whether a filter leaves this service out: it stays in place, faded. */
		faded?: (svc: GraphServiceInfo) => boolean;
		/** The stack drawn, with its substacks; null draws every stack, and the services in none. */
		rootStackId: string | null;
		services: GraphServiceInfo[];
		/** Every stack's name, for a dependency outside this tree. */
		stackNames: Map<string, string>;
		stacks: StackNode[];
		/** Wraps each card, for the service context menu. */
		wrapper?: Snippet<[GraphServiceInfo, Snippet]>;
	}

	const {
		deps,
		faded = () => false,
		rootStackId,
		services,
		stackNames,
		stacks,
		wrapper,
	}: Props = $props();

	const roots = $derived(
		rootStackId
			? stacks.filter((s) => s.id === rootStackId)
			: childrenOf(null).filter(occupied),
	);
	const localIds = $derived(new Set(stacks.map((s) => s.id)));
	const depMap = $derived(new Map(Object.entries(deps)));
	const byId = $derived(new Map(services.map((svc) => [svc.id, svc])));
	const outside = $derived(
		services.filter((svc) => !(svc.stackId && localIds.has(svc.stackId))),
	);

	function membersOf(stackId: string): string[] {
		return services.filter((svc) => svc.stackId === stackId).map((s) => s.id);
	}

	function childrenOf(stackId: string | null): StackNode[] {
		return stacks
			.filter((s) => (s.parentId ?? null) === stackId)
			.toSorted((a, b) => a.name.localeCompare(b.name));
	}

	/** Whether a stack, or one under it, holds a service. */
	function occupied(stack: StackNode): boolean {
		return (
			membersOf(stack.id).length > 0 || childrenOf(stack.id).some(occupied)
		);
	}

	let canvas = $state<HTMLDivElement | null>(null);
	let edges = $state<{ d: string; from: string; key: string; to: string }[]>(
		[],
	);
	let focused = $state<string | null>(null);

	/** Measures every card and draws an arrow from each service to what it uses. */
	function measure() {
		if (!canvas) {
			return;
		}
		const origin = canvas.getBoundingClientRect();
		const boxes = new Map<string, Box>();
		for (const el of canvas.querySelectorAll<HTMLElement>("[data-node]")) {
			const r = el.getBoundingClientRect();
			boxes.set(el.dataset.node ?? "", {
				bottom: r.bottom - origin.top,
				left: r.left - origin.left,
				right: r.right - origin.left,
				top: r.top - origin.top,
			});
		}
		edges = edgePaths(
			[...depMap].flatMap(([from, targets]) =>
				targets.map((to) => ({ from, to })),
			),
			boxes,
		);
	}

	/** Whether either end of an edge is filtered out. */
	function edgeFaded(edge: { from: string; to: string }): boolean {
		return [edge.from, edge.to].some((id) => {
			const svc = byId.get(id);
			return svc !== undefined && faded(svc);
		});
	}

	$effect(() => {
		if (!canvas) {
			return;
		}
		void services;
		void deps;
		void tick().then(measure);
		const observer = new ResizeObserver(() => measure());
		observer.observe(canvas);
		return () => observer.disconnect();
	});
</script>

{#snippet card(svc: GraphServiceInfo)}
	{#snippet body()}
		<a
			class="bg-surface hover:bg-surface-2 relative flex h-15 w-52 items-center gap-2.5 rounded-md border px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 {[
				'failed',
				'missing',
			].includes(svc.currentStatus)
				? 'border-bad'
				: 'border-border-light'} {faded(svc) ? 'opacity-25' : ''}"
			data-node={svc.id}
			href={resolve("/(protected)/services/[serviceId]", { serviceId: svc.id })}
			onblur={() => (focused = null)}
			onfocus={() => (focused = svc.id)}
			onmouseenter={() => (focused = svc.id)}
			onmouseleave={() => (focused = null)}
		>
			<Mark
				bare
				brand={serviceBrand(svc)}
				class="size-5"
				icon={svc.icon}
				name={svc.name}
			/>
			<span class="min-w-0">
				<span class="text-text block truncate font-semibold">{svc.name}</span>
				<StatusBadge
					class="text-xs"
					status={svc.currentStatus as ContainerStatus}
				/>
			</span>
		</a>
	{/snippet}
	{#if wrapper}
		{@render wrapper(svc, body)}
	{:else}
		{@render body()}
	{/if}
{/snippet}

{#snippet layers(ids: string[])}
	<div class="flex flex-1 items-center gap-19">
		{#each dependencyLayers(ids, depMap) as column, i (i)}
			<div class="flex shrink-0 flex-col gap-4">
				{#each column as id (id)}
					{const svc = $derived(byId.get(id))}
					{#if svc}{@render card(svc)}{/if}
				{/each}
			</div>
		{/each}
	</div>
{/snippet}

{#snippet members(stack: StackNode)}
	{const ids = $derived(membersOf(stack.id))}
	{const children = $derived(childrenOf(stack.id))}
	{#if ids.length > 0}
		{@render layers(ids)}
	{:else if children.length === 0}
		<p class="text-text-muted">No services yet.</p>
	{/if}
	{#each children as child (child.id)}
		<section class="flex flex-col gap-3" aria-label={child.name}>
			<h3 class="font-semibold">
				<a
					class="hover:underline"
					href={resolve("/(protected)/stacks/[stackId]", { stackId: child.id })}
					>{child.name}</a
				>
			</h3>
			{@render members(child)}
		</section>
	{/each}
{/snippet}

<div class="flex flex-col gap-4">
	<div
		class="relative flex flex-wrap gap-6"
		data-slot="diagram"
		bind:this={canvas}
	>
		{#each roots as root (root.id)}
			<section
				class="border-border bg-side flex max-w-full flex-auto flex-col gap-4 overflow-x-auto rounded-xl border px-5.75 pt-3.75 pb-4.75"
				aria-label={root.name}
				onscroll={measure}
			>
				{#if !rootStackId}
					<h2 class="section-title">
						<a
							class="hover:underline"
							href={resolve("/(protected)/stacks/[stackId]", {
								stackId: root.id,
							})}>{root.name}</a
						>
					</h2>
				{/if}
				{@render members(root)}
			</section>
		{/each}
		{#if outside.length > 0}
			<section
				class="border-border bg-side flex max-w-full flex-auto flex-col gap-4 overflow-x-auto rounded-xl border px-5.75 pt-3.75 pb-4.75"
				aria-label={rootStackId ? "From other stacks" : "No stack"}
				onscroll={measure}
			>
				<h2 class="section-title">
					{rootStackId ? "From other stacks" : "No stack"}
				</h2>
				<div class="flex flex-col gap-4">
					{#each outside as svc (svc.id)}
						<div>
							{@render card(svc)}
							{#if rootStackId}
								<p class="text-text-subtle mt-1 text-xs">
									{svc.stackId
										? (stackNames.get(svc.stackId) ?? "Another stack")
										: "No stack"}
								</p>
							{/if}
						</div>
					{/each}
				</div>
			</section>
		{/if}
		<svg
			class="text-text-subtle pointer-events-none absolute inset-0 size-full overflow-visible"
			aria-hidden="true"
		>
			<defs>
				<marker
					id="stack-diagram-arrow"
					markerHeight="10"
					markerUnits="userSpaceOnUse"
					markerWidth="10"
					orient="auto-start-reverse"
					refX="8"
					refY="5"
					viewBox="0 0 10 10"
					><path
						d="M3 1 L8 5 L3 9"
						fill="none"
						stroke="context-stroke"
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="1.5"
					/></marker
				>
			</defs>
			{#each edges as edge (edge.key)}
				{const lit = $derived(focused === edge.from || focused === edge.to)}
				<path
					class="{lit ? 'text-accent' : ''} {edgeFaded(edge) ||
					(focused && !lit)
						? 'opacity-25'
						: ''}"
					d={edge.d}
					fill="none"
					marker-end="url(#stack-diagram-arrow)"
					stroke="currentColor"
					stroke-width="1.5"
				/>
			{/each}
		</svg>
	</div>
	<p class="text-text-muted text-xs">
		An arrow points to a service that the first one uses.
	</p>
</div>
