<script lang="ts" module>
	import type { GraphServiceInfo } from "#lib/service/graph.js";
	import type { RevisionHealth } from "#lib/types.js";

	export type TableService = GraphServiceInfo & {
		domain: string | null;
		swarmServiceId: string | null;
	};

	export interface TableRow {
		/** What it uses that has its own row elsewhere, by name. */
		mentions: TableService[];
		/** What only it uses, folded under its row. */
		nested: TableService[];
		service: TableService;
	}

	export interface ServiceHealth {
		health: RevisionHealth | null;
		reason: string | null;
	}

	export interface TableGroup {
		depth: number;
		/** The stack's page. */
		href?: string;
		key: string;
		label: string;
		rows: TableRow[];
	}
</script>

<script lang="ts">
	import { resolve } from "$app/paths";
	import { ArrowDown, ChevronRight } from "@lucide/svelte";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import type { Snippet } from "svelte";
	import { SvelteSet } from "svelte/reactivity";

	import Mark from "#lib/components/mark.svelte";
	import PreviewRows from "#lib/components/preview-rows.svelte";
	import ServiceName from "#lib/components/service/name.svelte";
	import Sparkline from "#lib/components/sparkline.svelte";
	import StatusBadge from "#lib/components/status/badge.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import type { ListSelection } from "#lib/list/selection.svelte.js";
	import { type Lane, laneBucketRange } from "#lib/monitoring/lanes.js";
	import { engineOf, serviceBrand } from "#lib/service/engine.js";
	import type { PreviewRow } from "#lib/service/graph.js";
	import type { ContainerStatus } from "#lib/types.js";
	import { clockLabel } from "#lib/ui/chart-hover.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { formatCount } from "#lib/ui/metrics-format.js";

	interface Props {
		actions: Snippet<[TableService]>;
		groups: TableGroup[];
		health: (svc: TableService) => ServiceHealth;
		lanes: Record<string, Lane> | null;
		lastDeploy: Record<string, Date>;
		/** Flat list: the second column names the stack instead of what a service uses. */
		flat: boolean;
		/** Every folded row opened, while a filter is on. */
		openAll: boolean;
		previews: Map<string, PreviewRow[]>;
		selecting: boolean;
		selection: ListSelection;
		stackName: (svc: TableService) => string;
		status: (svc: TableService) => ContainerStatus;
		wrapper: Snippet<[TableService, Snippet<[Record<string, unknown>]>]>;
	}

	const {
		actions,
		flat,
		groups,
		health,
		lanes,
		lastDeploy,
		openAll,
		previews,
		selecting,
		selection,
		stackName,
		status,
		wrapper,
	}: Props = $props();

	const opened = new SvelteSet<string>();

	/** A lane's half-hour counts summed into two-hour steps, so the sparkline reads as a trend rather than noise. */
	function steps(counts: number[]): number[] {
		return Array.from({ length: Math.ceil(counts.length / 4) }, (_, i) =>
			counts.slice(i * 4, i * 4 + 4).reduce((sum, n) => sum + n, 0),
		);
	}

	/** Names for a row's "Uses" button: the engines or services behind it, or how many there are past two. */
	function usesLabel(row: TableRow, extra: number): string {
		const total = row.nested.length + extra;
		if (row.nested.length === 0) {
			return `${extra} ${extra === 1 ? "copy" : "copies"}`;
		}
		return total > 2
			? `${total} services`
			: [
					...row.nested.map((svc) => engineOf(svc) ?? svc.name),
					...(extra > 0 ? [`${extra} ${extra === 1 ? "copy" : "copies"}`] : []),
				].join(", ");
	}

	function toggle(id: string) {
		if (!opened.delete(id)) {
			opened.add(id);
		}
	}
</script>

{#snippet deployed(svc: TableService)}
	{const at = $derived(lastDeploy[svc.id])}
	{#if at}
		<time datetime={new Date(at).toISOString()} title={at.toLocaleString()}
			>{timeAgo(at)}</time
		>
	{:else}
		Never
	{/if}
{/snippet}

{#snippet requests(svc: TableService)}
	{const lane = $derived(lanes?.[svc.id])}
	{#if svc.domain && lane}
		<Sparkline
			class="relative z-10 w-27.5"
			color="var(--color-text-muted)"
			filled={false}
			placement="below"
			values={steps(lane.requests)}
		>
			{#snippet tip(step)}
				{clockLabel(laneBucketRange(lane.start, step * 4).from)}, {formatCount(
					steps(lane.requests)[step] ?? 0,
				)}
			{/snippet}
		</Sparkline>
	{/if}
{/snippet}

{#snippet serviceRow(row: TableRow)}
	{const svc = $derived(row.service)}
	{const kids = $derived(previews.get(svc.id) ?? [])}
	{const open = $derived(openAll || opened.has(svc.id))}
	{const foldable = $derived(row.nested.length + kids.length > 0)}
	{const check = $derived(health(svc))}
	{const canary = $derived(kids.some((kid) => kid.kind === "canary"))}
	{#snippet main(props: Record<string, unknown>)}
		<tr
			{...props}
			class={flat ? "*:py-2!" : "*:py-2.5!"}
			data-row
			data-selected={selection.has(svc.id) || undefined}
			data-service-row={svc.id}
		>
			<th scope="row">
				<div class="flex items-center gap-3">
					{#if selecting}
						<Checkbox
							aria-label="Select {svc.name}"
							checked={selection.has(svc.id)}
							onCheckedChange={() => selection.toggle(svc.id)}
						/>
					{/if}
					<ServiceName {canary} service={svc} />
				</div>
			</th>
			<td>
				{#if flat}
					{stackName(svc)}
				{:else if foldable}
					<button
						class="flex h-9 cursor-pointer items-center gap-2"
						aria-expanded={open}
						aria-label="Services used by {svc.name}"
						onclick={() => toggle(svc.id)}
						type="button"
					>
						{#each row.nested
							.filter((dep) => serviceBrand(dep))
							.slice(0, 2) as dep (dep.id)}
							<Mark
								bare
								brand={serviceBrand(dep)}
								class="size-4"
								name={dep.name}
							/>
						{/each}
						<span class="whitespace-nowrap">{usesLabel(row, kids.length)}</span>
						<ChevronRight
							class="text-text-subtle size-3.5 {open ? 'rotate-90' : ''}"
						/>
					</button>
				{:else if row.mentions.length > 2}
					{row.mentions.length} services
				{:else}
					{row.mentions.map((dep) => dep.name).join(", ")}
				{/if}
			</td>
			<td title={check.reason ?? undefined}>
				<StatusBadge health={check.health} status={status(svc)} />
			</td>
			<td>{@render requests(svc)}</td>
			<td class="whitespace-nowrap">{@render deployed(svc)}</td>
			<td class="text-right">{@render actions(svc)}</td>
		</tr>
	{/snippet}
	{@render wrapper(svc, main)}
	{#if foldable && open && !flat}
		{#each row.nested as dep (dep.id)}
			{#snippet child(props: Record<string, unknown>)}
				<tr
					{...props}
					class="*:py-1!"
					data-row
					data-selected={selection.has(dep.id) || undefined}
					data-service-row={dep.id}
				>
					<th scope="row">
						<div class="flex items-center gap-3 pl-12">
							{#if selecting}
								<Checkbox
									aria-label="Select {dep.name}"
									checked={selection.has(dep.id)}
									onCheckedChange={() => selection.toggle(dep.id)}
								/>
							{/if}
							<a
								class="text-text flex h-9 items-center gap-3 font-medium"
								href="{resolve('services')}/{dep.id}"
							>
								<Mark
									bare
									brand={serviceBrand(dep)}
									class="size-4.5"
									icon={dep.icon}
									name={dep.name}
								/>
								{dep.name}
							</a>
						</div>
					</th>
					<td></td>
					<td>
						<StatusBadge health={health(dep).health} status={status(dep)} />
					</td>
					<td></td>
					<td class="whitespace-nowrap">{@render deployed(dep)}</td>
					<td class="text-right">{@render actions(dep)}</td>
				</tr>
			{/snippet}
			{@render wrapper(dep, child)}
		{/each}
		{#if kids.length > 0}
			<tr>
				<td class="py-1!" colspan="6">
					<PreviewRows class="pl-12" previews={kids} />
				</td>
			</tr>
		{/if}
	{/if}
{/snippet}

<TableFrame
	class="max-md:hidden"
	label={flat ? "All services, latest deploy first" : "Services by stack"}
	minWidth="53.75rem"
>
	<thead>
		<tr class={flat ? "" : "[&>th]:pb-0!"}>
			<th class="w-[36%]" scope="col">
				{#if selecting}
					<label class="inline-flex items-center gap-3">
						<Checkbox
							aria-label="Select all services"
							checked={selection.allVisible}
							indeterminate={selection.count > 0 && !selection.allVisible}
							onCheckedChange={() => selection.toggleAllVisible()}
						/>
						Service
					</label>
				{:else}
					Service
				{/if}
			</th>
			<th class="w-[20%]" scope="col">{flat ? "Stack" : "Uses"}</th>
			<th class="w-[14%]" scope="col">Status</th>
			<th class="w-[14%]" scope="col">Requests, 24 h</th>
			<th class="w-[10%]" scope="col">
				{#if flat}
					<span class="text-text inline-flex items-center gap-1"
						>Last deploy<ArrowDown class="size-3.5" /></span
					>
				{:else}
					Last deploy
				{/if}
			</th>
			<th class="w-[6%]" scope="col"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	{#each groups as group (group.key)}
		<tbody>
			{#if !flat}
				<tr>
					<th class="border-0! pt-6.5! pb-1.5!" colspan="6" scope="rowgroup">
						<h2
							class="section-title"
							style:padding-left="{group.depth * 1.5}rem"
						>
							{#if group.href}
								<a class="hover:underline" href={group.href}>{group.label}</a>
							{:else}
								{group.label}
							{/if}
						</h2>
					</th>
				</tr>
			{/if}
			{#each group.rows as row (row.service.id)}{@render serviceRow(row)}{/each}
		</tbody>
	{/each}
</TableFrame>

<div class="flex flex-col gap-5 md:hidden" data-slot="services-mobile">
	{#each groups as group (group.key)}
		<section>
			{#if !flat}<h2 class="section-title">{group.label}</h2>{/if}
			<ul>
				{#each group.rows as row (row.service.id)}
					{const svc = $derived(row.service)}
					<li
						class="border-border flex items-center justify-between gap-3 border-b py-2.5"
					>
						<ServiceName service={svc} />
						<StatusBadge health={health(svc).health} status={status(svc)} />
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>
