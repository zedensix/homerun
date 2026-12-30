<script lang="ts">
	import { resolve } from "$app/paths";
	import { page as appPage } from "$app/state";
	import {
		Layers,
		LayoutGrid,
		List,
		Network,
		Plus,
		Server,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import type { Snippet } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import Segmented from "#lib/components/segmented.svelte";
	import ServiceContextMenu from "#lib/components/service/context-menu.svelte";
	import ServiceMenuHost from "#lib/components/service/menu-host.svelte";
	import StackDiagram from "#lib/components/stack/diagram.svelte";
	import { SERVICE_STATUS_CONFIG, UNGROUPED_LABEL } from "#lib/constants.js";
	import { ListSelection } from "#lib/list/selection.svelte.js";
	import { BASE_SORTS } from "#lib/list/sorts.js";
	import { getLanes } from "#lib/remote/lanes.remote.js";
	import { syncServiceStatuses } from "#lib/remote/service-status.remote.js";
	import { getServiceUsage } from "#lib/remote/stats.remote.js";
	import type {
		ServiceFacets,
		ServiceListing,
	} from "#lib/server/service/listing.js";
	import { primaryHostname } from "#lib/service/domains.js";
	import { isDatabaseService } from "#lib/service/engine.js";
	import {
		type GraphServiceInfo,
		matchesServiceQuery,
		type PreviewRow,
		previewsByParent,
	} from "#lib/service/graph.js";
	import { ancestorIds, flattenStackTree } from "#lib/service/stack-tree.js";
	import type { ContainerStatus } from "#lib/types.js";

	import BulkBar from "./bulk-bar.svelte";
	import ServiceRowMenu from "./service-row-menu.svelte";
	import ServicesTable, {
		type ServiceHealth,
		type TableGroup,
		type TableRow,
		type TableService,
	} from "./services-table.svelte";

	interface Props {
		facets: ServiceFacets | undefined;
		filtered: boolean;
		listing: ServiceListing;
		page: number;
		perPage: number;
		/** Checkboxes on every row, for the bulk actions. */
		selecting: boolean;
		serviceDomain: string;
		view: "diagram" | "list" | "tree";
	}

	const {
		facets,
		filtered,
		listing: data,
		page,
		perPage,
		selecting,
		serviceDomain,
		view: mode,
	}: Props = $props();

	const VIEWS = [
		{ icon: Layers, id: "tree", label: "By stack" },
		{ icon: List, id: "list", label: "List" },
		{ icon: Network, id: "diagram", label: "Diagram" },
	] as const;

	/** The URL's comma-separated values for one filter key. */
	function urlValues(key: string): string[] {
		return (appPage.url.searchParams.get(key) ?? "")
			.split(",")
			.map((value) => value.trim())
			.filter(Boolean);
	}

	/** This page's URL with `key` set to `value` (or removed when empty), back on page 1. */
	function hrefWith(key: string, value: string): string {
		const params = new URLSearchParams(appPage.url.search);
		if (value) {
			params.set(key, value);
		} else {
			params.delete(key);
		}
		params.delete("page");
		const query = params.toString();
		return `${resolve("services")}${query ? `?${query}` : ""}`;
	}

	/** How many services are in any of `statuses`. */
	function countOf(...statuses: ContainerStatus[]): number {
		return statuses.reduce(
			(total, status) => total + (facets?.statusCounts[status] ?? 0),
			0,
		);
	}

	const stackNames = $derived(new Map(data.stacks.map((s) => [s.id, s.name])));
	const stackSlugs = $derived(new Map(data.stacks.map((s) => [s.id, s.slug])));

	/** Whether a dependency-tree service passes the URL's search, status and stack filters, as the server applies them to the flat list. */
	function passesFilters(svc: TableService): boolean {
		const statuses = urlValues("status");
		const stacks = urlValues("stack");
		return (
			matchesServiceQuery(svc, appPage.url.searchParams.get("q") ?? "") &&
			(statuses.length === 0 || statuses.includes(svc.currentStatus)) &&
			(stacks.length === 0 ||
				stacks.includes(stackNames.get(svc.stackId ?? "") ?? UNGROUPED_LABEL))
		);
	}

	const shown = $derived<TableService[]>(
		data.tree
			? data.tree.services.filter(passesFilters)
			: data.services.map((svc) => ({
					category: svc.category,
					containerId: svc.containerId,
					currentStatus: svc.currentStatus,
					desiredState: svc.desiredState,
					domain: primaryHostname(
						svc,
						stackSlugs.get(svc.stackId ?? ""),
						serviceDomain,
					),
					icon: svc.icon,
					id: svc.id,
					image: `${svc.image}:${svc.tag}`,
					name: svc.name,
					slug: svc.slug,
					stackId: svc.stackId,
					swarmServiceId: svc.swarmServiceId,
				})),
	);

	const shownIds = $derived(new Set(shown.map((svc) => svc.id)));

	const previews = $derived<Map<string, PreviewRow[]>>(
		data.tree
			? previewsByParent(data.tree.previews)
			: new Map(data.services.map((svc) => [svc.id, svc.previews])),
	);

	/** Whether a service gets folded under the ones using it rather than a row of its own: a database, or anything with no address. */
	function foldable(svc: TableService): boolean {
		return !svc.domain || isDatabaseService(svc);
	}

	/** One stack's services as rows: whatever only backs another service folded under the first one using it. */
	function stackRows(services: TableService[]): TableRow[] {
		const byId = new Map(services.map((svc) => [svc.id, svc]));
		const uses = (svc: TableService) =>
			(data.tree?.deps[svc.id] ?? []).flatMap((id) => byId.get(id) ?? []);
		const placed = new Set<string>();
		const rows: TableRow[] = [];
		const add = (service: TableService) => {
			placed.add(service.id);
			const nested: TableService[] = [];
			const queue = uses(service);
			while (queue.length > 0) {
				const dep = queue.shift();
				if (dep && !placed.has(dep.id) && foldable(dep)) {
					placed.add(dep.id);
					nested.push(dep);
					queue.push(...uses(dep));
				}
			}
			const folded = new Set(nested.map((dep) => dep.id));
			rows.push({
				mentions: uses(service).filter((dep) => !folded.has(dep.id)),
				nested,
				service,
			});
		};
		const fronts = services.filter((svc) => !foldable(svc));
		for (const svc of fronts) {
			add(svc);
		}
		const used = new Set(
			services.flatMap((svc) => uses(svc).map((dep) => dep.id)),
		);
		for (const svc of services.toSorted(
			(a, b) => Number(used.has(a.id)) - Number(used.has(b.id)),
		)) {
			if (!placed.has(svc.id)) {
				add(svc);
			}
		}
		return rows;
	}

	/** When a service was last deployed, 0 for never. */
	function deployedAt(svc: TableService): number {
		const at = data.lastDeploy[svc.id];
		return at ? new Date(at).getTime() : 0;
	}

	/** Whether the URL asks for an order of its own, which the server has applied. */
	const sorted = $derived(appPage.url.searchParams.has("sort"));

	const groups = $derived.by<TableGroup[]>(() => {
		if (mode === "list") {
			return [
				{
					depth: 0,
					key: "all",
					label: "",
					rows: shown
						.toSorted((a, b) => (sorted ? 0 : deployedAt(b) - deployedAt(a)))
						.map((service) => ({ mentions: [], nested: [], service })),
				},
			];
		}
		const byStack = new Map<string | null, TableService[]>();
		for (const svc of shown) {
			const key = svc.stackId ?? null;
			byStack.set(key, [...(byStack.get(key) ?? []), svc]);
		}
		const parents = new Map(data.stacks.map((s) => [s.id, s.parentId]));
		const used = new Set(
			[...byStack.keys()]
				.filter((id): id is string => id !== null)
				.flatMap((id) => [id, ...ancestorIds(id, parents)]),
		);
		const stacked = flattenStackTree(
			data.stacks.filter((s) => used.has(s.id)),
		).map(({ depth, stack }) => ({
			depth,
			href: resolve("/(protected)/stacks/[stackId]", { stackId: stack.id }),
			key: stack.id,
			label: stack.name,
			rows: stackRows(byStack.get(stack.id) ?? []),
		}));
		const ungrouped = byStack.get(null);
		return ungrouped
			? [
					...stacked,
					{
						depth: 0,
						key: "ungrouped",
						label: UNGROUPED_LABEL,
						rows: stackRows(ungrouped),
					},
				]
			: stacked;
	});

	const selection = new ListSelection(() =>
		mode === "diagram" || !selecting ? [] : shown.map((svc) => svc.id),
	);

	const synced = $derived(
		syncServiceStatuses(
			shown
				.filter((svc) => svc.containerId || svc.swarmServiceId)
				.map((svc) => svc.id),
		),
	);
	const liveStatus = $derived(
		new Map((synced.current ?? []).map((row) => [row.id, row.status])),
	);

	const liveHealth = $derived(
		new Map(
			(synced.current ?? []).map((row) => [
				row.id,
				{ health: row.health, reason: row.healthReason },
			]),
		),
	);

	function statusOf(svc: TableService): ContainerStatus {
		return liveStatus.get(svc.id) ?? (svc.currentStatus as ContainerStatus);
	}

	function healthOf(svc: TableService): ServiceHealth {
		return liveHealth.get(svc.id) ?? { health: null, reason: null };
	}

	const lanes = $derived(
		getLanes((data.tree?.services ?? data.services).map((svc) => svc.id)),
	);
	const usage = getServiceUsage();

	let menuHost = $state<ReturnType<typeof ServiceMenuHost>>();
</script>

{#if data.total === 0 && !filtered}
	<EmptyState
		icon={Server}
		subtitle="Point at an image, give it a name, and it runs."
		title="No services yet"
	>
		<Button href={resolve("services/new")}
			><Plus class="size-4" />Deploy your first service</Button
		>
		<Button href={resolve("templates")} variant="outline"
			><LayoutGrid class="size-4" />Start from a template</Button
		>
	</EmptyState>
{:else}
	<div class="flex flex-col gap-5 {selection.count > 0 ? 'pb-20' : ''}">
		<div class="max-md:hidden">
			<EntityToolbar
				filters={[
					{
						key: "stack",
						label: "Stack",
						options: (facets?.stacks ?? []).map((name) => ({
							label: name,
							value: name,
						})),
					},
				]}
				placeholder="Filter by name or domain"
				quick={{
					key: "status",
					label: "Filter by status",
					options: [
						{ count: facets?.total, label: "All", value: "" },
						{
							count: facets && countOf("running"),
							label: "Running",
							value: "running",
						},
						{
							count: facets && countOf("failed", "missing"),
							label: "Failing",
							value: "failed,missing",
						},
						{
							count: facets && countOf("stopped"),
							label: "Stopped",
							value: "stopped",
						},
					],
				}}
				sorts={mode === "list" ? BASE_SORTS : []}
			>
				{#snippet trailing()}
					<Segmented
						active={mode}
						label="View"
						segments={VIEWS.map((option) => ({
							...option,
							href: hrefWith("view", option.id === "tree" ? "" : option.id),
						}))}
					/>
				{/snippet}
			</EntityToolbar>
		</div>

		{#if shown.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{:else if mode === "diagram" && data.tree}
			<StackDiagram
				deps={data.tree.deps}
				rootStackId={null}
				services={data.tree.services.map((svc) => ({
					...svc,
					currentStatus: statusOf(svc),
				}))}
				faded={(svc) => !shownIds.has(svc.id)}
				{stackNames}
				stacks={data.stacks}
				{wrapper}
			/>
		{:else}
			<ServicesTable
				{actions}
				flat={mode === "list"}
				{groups}
				health={healthOf}
				lanes={lanes.current ?? null}
				lastDeploy={data.lastDeploy}
				latestFirst={!sorted}
				openAll={filtered}
				{previews}
				{selecting}
				{selection}
				stackName={(svc) =>
					stackNames.get(svc.stackId ?? "") ?? UNGROUPED_LABEL}
				status={statusOf}
				usage={usage.current ?? {}}
				wrapper={rowWrapper}
			/>

			{#if mode === "list"}
				<Pagination label="services" {page} {perPage} total={data.total} />
			{/if}
		{/if}
	</div>
{/if}

{#snippet wrapper(svc: GraphServiceInfo, body: Snippet)}
	<ServiceContextMenu
		onaction={(op, id) => menuHost?.run(op, id)}
		ongroup={(s) => menuHost?.group(s)}
		onlink={(s) => menuHost?.link(s)}
		onungroup={(s) => menuHost?.ungroup(s)}
		service={svc}
	>
		{@render body()}
	</ServiceContextMenu>
{/snippet}

{#snippet rowWrapper(
	svc: TableService,
	row: Snippet<[Record<string, unknown>]>,
)}
	<ServiceContextMenu
		onaction={(op, id) => menuHost?.run(op, id)}
		ongroup={(s) => menuHost?.group(s)}
		onlink={(s) => menuHost?.link(s)}
		onungroup={(s) => menuHost?.ungroup(s)}
		{row}
		service={svc}
	/>
{/snippet}

{#snippet actions(svc: TableService)}
	<ServiceRowMenu
		onaction={(op, id) => menuHost?.run(op, id)}
		ongroup={(s) => menuHost?.group(s)}
		onlink={(s) => menuHost?.link(s)}
		onungroup={(s) => menuHost?.ungroup(s)}
		service={svc}
	/>
{/snippet}

<BulkBar {selection} />

<ServiceMenuHost
	bind:this={menuHost}
	services={data.tree?.services ?? data.services}
	stacks={data.stacks}
/>
