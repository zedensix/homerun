<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import { Spinner } from "@zedensix/ui/spinner";

	import SelectAllRow from "#lib/components/select-all-row.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import type { ListSelection } from "#lib/list/selection.svelte.js";
	import type {
		MigrationOverview,
		MigrationServiceRow,
	} from "#lib/services/node-migration.service.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		canMove: (service: MigrationServiceRow) => boolean;
		movableCount: number;
		nodes: MigrationOverview["nodes"];
		queuedMessage: (
			result: { queued?: number; target?: string } | undefined,
		) => string;
		selection: ListSelection;
		services: MigrationServiceRow[];
		target: MigrationOverview["nodes"][number] | null;
	}

	const {
		canMove,
		movableCount,
		nodes,
		queuedMessage,
		selection,
		services,
		target,
	}: Props = $props();

	let movingId = $state<string | null>(null);

	const hostnames = $derived(
		new Map(nodes.map((node) => [node.id, node.hostname])),
	);

	/** The machine's hostname, or its id once it has left the swarm. */
	function host(id: string): string {
		return hostnames.get(id) ?? id;
	}

	function runsOn(nodeIds: string[]): string {
		return nodeIds.length === 0
			? "Not running"
			: nodeIds.map((id) => host(id)).join(", ");
	}

	function startsStack(index: number): boolean {
		return (
			index === 0 ||
			services[index - 1]?.stackName !== services[index]?.stackName
		);
	}
</script>

{#snippet links(label: string, entries: MigrationServiceRow["dependsOn"])}
	{#if entries.length > 0}
		<span class="text-text-subtle text-xs">
			{label}
			{#each entries as link, index (link.id)}{index > 0 ? ", " : ""}<a
					class="hover:text-text hover:underline"
					href={resolve("/(protected)/services/[serviceId]", {
						serviceId: link.id,
					})}>{link.name}</a
				>{/each}
		</span>
	{/if}
{/snippet}

{#snippet lastMove(job: MigrationServiceRow["lastJob"])}
	{#if !job}
		Never moved
	{:else}
		<span class="flex flex-col items-start gap-0.5">
			{#if job.status === "succeeded"}
				<State label="Moved" tone="ok" />
			{:else if job.status === "queued" || job.status === "running"}
				<State
					label={job.status === "queued" ? "Queued" : "Copying"}
					tone="busy"
				/>
			{:else}
				<State label="Failed" title={job.error ?? undefined} tone="bad" />
			{/if}
			{#if job.targetNodeId}
				<span class="text-text-subtle text-xs">to {host(job.targetNodeId)}</span
				>
			{/if}
			{#if job.error}
				<span
					class="text-bad line-clamp-2 text-xs wrap-anywhere"
					title={job.error}>{job.error}</span
				>
			{/if}
		</span>
	{/if}
{/snippet}

<div>
	<SelectAllRow
		noun="movable services"
		{selection}
		visibleCount={movableCount}
	/>
	<TableFrame label="Services" minWidth="56rem">
		<thead>
			<tr>
				<th class="w-9"><span class="sr-only">Selected</span></th>
				<th class="w-[36%]">Service</th>
				<th class="w-[16%]">Runs on</th>
				<th class="w-[22%]">Files</th>
				<th class="w-[16%]">Last move</th>
				<th class="w-[10%]"><span class="sr-only">Actions</span></th>
			</tr>
		</thead>
		<tbody>
			{#each services as service, index (service.id)}
				{const movable = $derived(canMove(service))}
				{const elsewhere = $derived(
					service.onlyToNodeId && service.onlyToNodeId !== target?.id
						? service.onlyToNodeId
						: null,
				)}
				{#if startsStack(index)}
					<tr>
						<th class="text-text-subtle text-xs" colspan="6" scope="colgroup"
							>{service.stackName ?? "Not in a stack"}</th
						>
					</tr>
				{/if}
				<tr data-row>
					<td>
						<Checkbox
							aria-label="Select {service.name}"
							checked={selection.has(service.id)}
							disabled={!movable}
							onCheckedChange={() => selection.toggle(service.id)}
						/>
					</td>
					<th scope="row">
						<span class="flex min-w-0 flex-col">
							<a
								class="text-text font-semibold wrap-anywhere"
								href={resolve("/(protected)/services/[serviceId]", {
									serviceId: service.id,
								})}>{service.name}</a
							>
							{@render links("Uses", service.dependsOn)}
							{@render links("Used by", service.dependedOnBy)}
							{#if elsewhere}
								<span class="text-bad text-xs"
									>Can only move to {host(elsewhere)} for now.</span
								>
							{/if}
							{#each service.blockers as blocker (blocker)}
								<span class="text-bad text-xs">{blocker}</span>
							{/each}
							{#each service.warnings as warning (warning)}
								<span class="text-warn text-xs">{warning}</span>
							{/each}
						</span>
					</th>
					<td>
						<span class="flex flex-col">
							{runsOn(service.nodeIds)}
							{#if service.pinnedNodeId}
								<span class="text-text-subtle text-xs"
									>Pinned to {host(service.pinnedNodeId)}</span
								>
							{/if}
						</span>
					</td>
					<td>
						{#if service.mounts.length === 0}
							None
						{:else}
							{#each service.mounts as mount (mount.source)}
								<span
									class="block text-xs wrap-anywhere"
									title={mount.kind === "bind"
										? "A path on the host"
										: "A volume"}>{mount.source}</span
								>
							{/each}
						{/if}
					</td>
					<td>{@render lastMove(service.lastJob)}</td>
					<td class="text-right">
						{#if movable && target}
							<form
								action="?/migrate"
								method="POST"
								{@attach enhanced(
									enhanceToast({
										error: `Couldn't queue moving ${service.name}.`,
										loading: `Queueing ${service.name}`,
										onSettled: () => {
											movingId = null;
										},
										onStart: () => {
											movingId = service.id;
										},
										success: queuedMessage,
									}),
								)}
							>
								<input name="targetNodeId" type="hidden" value={target.id} />
								<input name="serviceId" type="hidden" value={service.id} />
								<Button
									aria-label="Move {service.name} to {target.hostname}"
									disabled={movingId === service.id}
									type="submit"
									variant="outline"
								>
									{#if movingId === service.id}<Spinner />{/if}
									Move
								</Button>
							</form>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
</div>
