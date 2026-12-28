<script lang="ts">
	import { resolve } from "$app/paths";
	import { LayoutGrid, Plus, Server } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount, type Snippet } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PreviewRows from "#lib/components/preview-rows.svelte";
	import ServiceContextMenu from "#lib/components/service/context-menu.svelte";
	import ServiceMenuHost from "#lib/components/service/menu-host.svelte";
	import ServiceName from "#lib/components/service/name.svelte";
	import StackDiagram from "#lib/components/stack/diagram.svelte";
	import StatusBadge from "#lib/components/status/badge.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import UnlinkDialog, {
		type UnlinkTarget,
	} from "#lib/components/unlink-dialog.svelte";
	import { syncServiceStatuses } from "#lib/remote/service-status.remote.js";
	import {
		type GraphServiceInfo,
		previewsByParent,
	} from "#lib/service/graph.js";
	import { flattenStackTree } from "#lib/service/stack-tree.js";
	import { title } from "#lib/store/title.js";
	import type { ContainerStatus } from "#lib/types.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	import ServiceRowMenu from "../../services/service-row-menu.svelte";

	const { data } = $props();
	const stack = $derived(data.stack);

	type Service = (typeof data.graph.services)[number];

	const FILTER_FROM = 9;

	onMount(() => title.set(stack.name));

	let menuHost = $state<ReturnType<typeof ServiceMenuHost>>();
	let unlinkOpen = $state(false);
	let unlink = $state<UnlinkTarget | null>(null);
	let search = $state("");

	const byId = $derived(new Map(data.graph.services.map((s) => [s.id, s])));
	const previews = $derived(previewsByParent(data.graph.previews));
	const stackNames = $derived(new Map(data.stacks.map((s) => [s.id, s.name])));
	const localIds = $derived(new Set(data.graph.stacks.map((s) => s.id)));
	const members = $derived(
		data.graph.services.filter(
			(svc) => svc.stackId && localIds.has(svc.stackId),
		),
	);

	/** Whether the filter keeps a service: by its name, slug, image or address, or by one of its copies. */
	function matches(svc: Service): boolean {
		const copies = (previews.get(svc.id) ?? []).flatMap((p) =>
			p.kind === "preview" ? [p.name, p.title, p.branch] : [p.name],
		);
		return [svc.name, svc.slug, svc.image, svc.domain, ...copies]
			.join(" ")
			.toLowerCase()
			.includes(search.trim().toLowerCase());
	}

	const groups = $derived(
		flattenStackTree(data.graph.stacks)
			.filter(
				({ stack: s }) =>
					s.id === stack.id ||
					data.graph.stacks.some((other) => other.id === s.parentId),
			)
			.map(({ depth, stack: section }) => ({
				depth,
				section,
				services: members.filter(
					(svc) => svc.stackId === section.id && matches(svc),
				),
			}))
			.filter(
				({ section, services }) =>
					services.length > 0 || (section.id !== stack.id && !search.trim()),
			),
	);

	const synced = $derived(
		syncServiceStatuses(
			members.filter((svc) => svc.deployed).map((svc) => svc.id),
		),
	);
	const live = $derived(
		new Map((synced.current ?? []).map((row) => [row.id, row])),
	);

	/** What a service connects to, by name, or how many past two. */
	function uses(svc: Service): string {
		const names = (data.graph.deps[svc.id] ?? []).flatMap(
			(id) => byId.get(id)?.name ?? [],
		);
		return names.length > 2 ? `${names.length} services` : names.join(", ");
	}

	const menu = {
		onaction: (op: "delete" | "restart" | "start" | "stop", id: string) =>
			menuHost?.run(op, id),
		ongroup: (svc: { id: string; name: string; stackId: string | null }) =>
			menuHost?.group(svc),
		onlink: (svc: { id: string; name: string; stackId: string | null }) =>
			menuHost?.link(svc),
		onungroup: (svc: { id: string; name: string; stackId: string | null }) =>
			menuHost?.ungroup(svc),
	};

	function askUnlink(
		from: { id: string; name: string },
		to: { id: string; keys: string[]; name: string },
	) {
		unlink = {
			from: { id: from.id, name: from.name },
			keys: to.keys,
			to: { id: to.id, name: to.name },
		};
		unlinkOpen = true;
	}
</script>

{#if members.length === 0 && data.graph.stacks.length === 1}
	<EmptyState
		icon={Server}
		subtitle="Add one, or start from a template."
		title="No services yet"
	>
		<div class="flex flex-wrap justify-center gap-2">
			<Button href="{resolve('templates')}?stackId={stack.id}" variant="outline"
				><LayoutGrid class="size-4" />From a template</Button
			>
			<Button href="{resolve('services/new')}?stackId={stack.id}"
				><Plus class="size-4" />Add a service</Button
			>
		</div>
	</EmptyState>
{:else if data.view === "diagram"}
	<StackDiagram
		deps={data.graph.deps}
		rootStackId={stack.id}
		services={data.graph.services}
		{stackNames}
		stacks={data.graph.stacks}
		{wrapper}
	/>
{:else}
	<div class="flex flex-col gap-5">
		{#if members.length >= FILTER_FROM}
			<Input
				class="max-w-70"
				aria-label="Filter services"
				placeholder="Filter services"
				type="search"
				bind:value={search}
			/>
		{/if}
		{#if groups.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{:else}
			<TableFrame label="Services of {stack.name}">
				<thead>
					<tr>
						<th class="w-[34%]" scope="col">Service</th>
						<th class="w-[20%]" scope="col">Internal address</th>
						<th class="w-[14%]" scope="col">Uses</th>
						<th class="w-[14%]" scope="col">Status</th>
						<th class="w-[12%]" scope="col">Last deploy</th>
						<th class="w-[6%]" scope="col"
							><span class="sr-only">Actions</span></th
						>
					</tr>
				</thead>
				{#each groups as { depth, section, services } (section.id)}
					<tbody>
						{#if section.id !== stack.id}
							<tr>
								<th
									class="border-0! pt-6.5! pb-1.5!"
									colspan="6"
									scope="rowgroup"
								>
									<h2
										class="section-title"
										style:padding-left="{(depth - 1) * 1.5}rem"
									>
										<a
											class="hover:underline"
											href={resolve("/(protected)/stacks/[stackId]", {
												stackId: section.id,
											})}>{section.name}</a
										>
									</h2>
								</th>
							</tr>
						{/if}
						{#each services as svc (svc.id)}
							{@render serviceRow(svc)}
						{:else}
							{#if section.id !== stack.id}
								<tr><td colspan="6">No services yet</td></tr>
							{/if}
						{/each}
					</tbody>
				{/each}
			</TableFrame>
		{/if}
	</div>
{/if}

{#snippet serviceRow(svc: Service)}
	{const kids = $derived(previews.get(svc.id) ?? [])}
	{const status = $derived(live.get(svc.id))}
	{const deployed = $derived(data.lastDeploy[svc.id])}
	{#snippet row(props: Record<string, unknown>)}
		<tr {...props} data-row data-service-row={svc.id}>
			<th scope="row">
				<ServiceName
					canary={kids.some((kid) => kid.kind === "canary")}
					service={svc}
				/>
			</th>
			<td class="font-mono text-[0.8125rem] wrap-anywhere"
				>{svc.slug}:{svc.containerPort}</td
			>
			<td>{uses(svc)}</td>
			<td title={status?.healthReason ?? undefined}>
				<StatusBadge
					health={status?.health ?? null}
					status={status?.status ?? (svc.currentStatus as ContainerStatus)}
				/>
			</td>
			<td class="whitespace-nowrap">
				{#if deployed}
					<time
						datetime={new Date(deployed).toISOString()}
						title={new Date(deployed).toLocaleString()}
						>{timeAgo(deployed)}</time
					>
				{:else}
					Never
				{/if}
			</td>
			<td class="text-right!"><ServiceRowMenu {...menu} service={svc} /></td>
		</tr>
	{/snippet}
	<ServiceContextMenu
		{...menu}
		links={data.graph.links[svc.id] ?? []}
		onunlink={askUnlink}
		{row}
		service={svc}
	/>
	{#if kids.length > 0}
		<tr>
			<td class="py-1!" colspan="6">
				<PreviewRows class="pl-12" previews={kids} />
			</td>
		</tr>
	{/if}
{/snippet}

{#snippet wrapper(svc: GraphServiceInfo, body: Snippet)}
	<ServiceContextMenu
		{...menu}
		links={data.graph.links[svc.id] ?? []}
		onunlink={askUnlink}
		service={svc}
	>
		{@render body()}
	</ServiceContextMenu>
{/snippet}

<UnlinkDialog link={unlink} bind:open={unlinkOpen} />

<ServiceMenuHost
	actionBase={resolve("services")}
	services={data.allServices}
	stacks={data.stacks}
	bind:this={menuHost}
/>
