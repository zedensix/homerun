<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import {
		ArrowRightLeft,
		CircleAlert,
		Server,
		TriangleAlert,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import * as Select from "@zedensix/ui/select";
	import { Spinner } from "@zedensix/ui/spinner";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import RunStatusBadge from "#lib/components/run-status-badge.svelte";
	import SelectAllRow from "#lib/components/select-all-row.svelte";
	import { ListSelection } from "#lib/list/selection.svelte.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("Migration"));

	const overview = $derived(data.overview);
	const hostnames = $derived(
		new Map(overview.nodes.map((node) => [node.id, node.hostname])),
	);

	let pickedNodeId = $state<string | null>(null);
	const targetNodeId = $derived(
		pickedNodeId ??
			overview.nodes.find((node) => node.id !== overview.localNodeId)?.id ??
			"",
	);
	const target = $derived(
		overview.nodes.find((node) => node.id === targetNodeId) ?? null,
	);

	function onTarget(service: (typeof overview.services)[number]): boolean {
		return (
			service.nodeIds.length > 0 &&
			service.nodeIds.every((id) => id === targetNodeId)
		);
	}

	function canMove(service: (typeof overview.services)[number]): boolean {
		return (
			service.blockers.length === 0 &&
			!onTarget(service) &&
			(!service.onlyToNodeId || service.onlyToNodeId === targetNodeId)
		);
	}

	function startsStack(index: number): boolean {
		return (
			index === 0 ||
			overview.services[index - 1]?.stackName !==
				overview.services[index]?.stackName
		);
	}

	const movable = $derived(overview.services.filter(canMove));
	const selection = new ListSelection(() => movable.map((s) => s.id));

	let moving = $state(false);
	let movingId = $state<string | null>(null);

	$effect(() => {
		const busy = overview.services.some(
			(service) =>
				service.lastJob?.status === "queued" ||
				service.lastJob?.status === "running",
		);
		if (!busy) {
			return;
		}
		const timer = setInterval(() => refreshAll(), 3000);
		return () => clearInterval(timer);
	});

	function runsOn(nodeIds: string[]): string {
		if (nodeIds.length === 0) {
			return "not running";
		}
		return nodeIds.map((id) => hostnames.get(id) ?? id).join(", ");
	}

	function servicesOn(nodeId: string): number {
		return overview.services.filter((service) =>
			service.nodeIds.includes(nodeId),
		).length;
	}

	function queuedMessage(
		data: { queued?: number; target?: string } | undefined,
	) {
		const count = data?.queued ?? 0;
		return `${count} ${count === 1 ? "migration" : "migrations"} to ${data?.target} queued : each service is copied while it runs, stopped for the last changes, then redeployed there.`;
	}
</script>

<div class="p-5 md:p-6">
	<div class="mb-8 flex flex-wrap items-start justify-between gap-4">
		<div>
			<h1 class="text-text text-lg font-semibold tracking-tight max-md:hidden">
				Migration
			</h1>
			<p class="text-text-muted mt-1 text-sm">
				Move services to another node of the swarm, one by one or in batches.
				Each one's volumes and host paths are copied while it runs, then it
				stops for the last changes and is redeployed there. Traffic keeps coming
				in through this manager the whole time.
			</p>
		</div>
		<Button href={resolve("remote-hosts")} variant="outline">Swarm nodes</Button
		>
	</div>

	{#if overview.nodes.length < 2}
		<EmptyState
			icon={ArrowRightLeft}
			subtitle="Join the new server to this swarm first: run the installer on this server with --move-to=root@<new server> --gradual, then come back here."
			title="No other node to move services to"
		/>
	{:else}
		<section class="mb-8">
			<h2 class="eyebrow mb-3">Nodes</h2>
			<div class="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
				{#each overview.nodes as node (node.id)}
					<div class="panel flex items-start gap-3 rounded-md p-4">
						<Server class="text-text-muted mt-0.5 size-4 shrink-0" />
						<div class="min-w-0">
							<p class="text-text truncate text-sm font-semibold">
								{node.hostname}
							</p>
							<p class="text-text-muted mt-0.5 text-xs">
								{node.role}{node.leader ? " (leader)" : ""} · {node.address} · {node.state}
							</p>
							<p class="text-text-subtle mt-0.5 text-xs">
								{servicesOn(node.id)} running service(s){node.id ===
								overview.localNodeId
									? " · runs Homerun"
									: ""}
							</p>
						</div>
					</div>
				{/each}
			</div>
		</section>

		<section>
			<div class="mb-3 flex flex-wrap items-center justify-between gap-3">
				<h2 class="eyebrow">Services</h2>
				<div class="flex flex-wrap items-center gap-2">
					<span class="text-text-muted text-xs">Move to</span>
					<Select.Root
						type="single"
						value={targetNodeId}
						onValueChange={(value) => {
							pickedNodeId = value;
							selection.clear();
						}}
					>
						<Select.Trigger class="w-56">
							{target?.hostname ?? "Pick a node"}
						</Select.Trigger>
						<Select.Content>
							{#each overview.nodes as node (node.id)}
								<Select.Item label={node.hostname} value={node.id} />
							{/each}
						</Select.Content>
					</Select.Root>
					<form
						action="?/migrate"
						method="POST"
						{@attach enhanced(
							enhanceToast({
								error: "Couldn't queue the migrations.",
								loading: "Queueing the migrations",
								onSettled: () => {
									moving = false;
								},
								onStart: () => {
									moving = true;
								},
								onSuccess: () => selection.clear(),
								success: queuedMessage,
							}),
						)}
					>
						<input name="targetNodeId" type="hidden" value={targetNodeId} />
						{#each selection.ids as id (id)}
							<input name="serviceId" type="hidden" value={id} />
						{/each}
						<Button
							disabled={moving || selection.count === 0 || !target}
							size="sm"
							type="submit"
						>
							{#if moving}
								<Spinner />
							{:else}
								<ArrowRightLeft class="size-4" />
							{/if}
							Move {selection.count} selected
						</Button>
					</form>
				</div>
			</div>

			{#if overview.services.length === 0}
				<EmptyState
					icon={ArrowRightLeft}
					subtitle="Deploy a service first: only deployed services can move."
					title="Nothing deployed yet"
				/>
			{:else}
				<SelectAllRow
					noun="movable services"
					{selection}
					visibleCount={movable.length}
				/>
				<div class="panel overflow-x-auto rounded-md">
					<table class="w-full text-sm">
						<thead>
							<tr
								class="border-border text-text-muted border-b text-left text-xs"
							>
								<th class="w-10 px-3 py-2"></th>
								<th class="px-3 py-2 font-medium">Service</th>
								<th class="px-3 py-2 font-medium">Runs on</th>
								<th class="px-3 py-2 font-medium">Data</th>
								<th class="px-3 py-2 font-medium">Last migration</th>
								<th class="px-3 py-2 font-medium">Notes</th>
								<th class="px-3 py-2"></th>
							</tr>
						</thead>
						<tbody>
							{#each overview.services as service, index (service.id)}
								{const movableHere = $derived(canMove(service))}
								{const job = $derived(service.lastJob)}
								{#if startsStack(index)}
									<tr class="border-border bg-surface-2/50 border-b">
										<td class="eyebrow px-3 py-1.5" colspan="7">
											{service.stackName ?? "Not in a stack"}
										</td>
									</tr>
								{/if}
								<tr
									class="border-border/60 hover:bg-surface-2 border-b align-top"
								>
									<td class="px-3 py-2.5">
										<Checkbox
											aria-label="Select {service.name}"
											checked={selection.has(service.id)}
											disabled={!movableHere}
											onCheckedChange={() => selection.toggle(service.id)}
										/>
									</td>
									<td class="px-3 py-2.5">
										<a
											class="text-text hover:text-accent font-medium"
											href={resolve("/(protected)/services/[serviceId]", {
												serviceId: service.id,
											})}>{service.name}</a
										>
										<p class="text-text-subtle text-xs">{service.slug}</p>
										{#if service.dependsOn.length > 0}
											<p class="text-text-muted mt-0.5 text-xs">
												uses
												{#each service.dependsOn as link, i (link.id)}{i > 0
														? ", "
														: ""}<a
														class="hover:text-accent underline-offset-2 hover:underline"
														href={resolve("/(protected)/services/[serviceId]", {
															serviceId: link.id,
														})}>{link.name}</a
													>{/each}
											</p>
										{/if}
										{#if service.dependedOnBy.length > 0}
											<p class="text-text-muted mt-0.5 text-xs">
												used by
												{#each service.dependedOnBy as link, i (link.id)}{i > 0
														? ", "
														: ""}<a
														class="hover:text-accent underline-offset-2 hover:underline"
														href={resolve("/(protected)/services/[serviceId]", {
															serviceId: link.id,
														})}>{link.name}</a
													>{/each}
											</p>
										{/if}
									</td>
									<td class="text-text-muted px-3 py-2.5 text-xs">
										{runsOn(service.nodeIds)}
										{#if service.pinnedNodeId}
											<p class="text-text-subtle">
												pinned to {hostnames.get(service.pinnedNodeId) ??
													service.pinnedNodeId}
											</p>
										{/if}
									</td>
									<td class="text-text-muted px-3 py-2.5 text-xs">
										{#if service.mounts.length === 0}
											none
										{:else}
											{#each service.mounts as mount (mount.source)}
												<p class="truncate" title={mount.source}>
													{mount.kind === "bind" ? "path" : "volume"}
													{mount.source}
												</p>
											{/each}
										{/if}
									</td>
									<td class="px-3 py-2.5 text-xs">
										{#if !job}
											<span class="text-text-subtle">never moved</span>
										{:else}
											<RunStatusBadge
												error={job.error}
												success={job.status === "succeeded"
													? true
													: job.status === "queued" || job.status === "running"
														? null
														: false}
											>
												{#snippet running()}
													<span
														class="text-text-muted flex items-center gap-1.5"
													>
														<Spinner class="size-3" />
														{job.status === "queued" ? "Queued" : "Copying"}
													</span>
												{/snippet}
											</RunStatusBadge>
											{#if job.targetNodeId}
												<p class="text-text-subtle mt-0.5">
													to {hostnames.get(job.targetNodeId) ??
														job.targetNodeId}
												</p>
											{/if}
											{#if job.error}
												<p
													class="mt-0.5 line-clamp-2 text-red-500"
													title={job.error}
												>
													{job.error}
												</p>
											{/if}
										{/if}
									</td>
									<td class="px-3 py-2.5 text-xs">
										{#if service.onlyToNodeId && service.onlyToNodeId !== targetNodeId}
											<p class="flex items-start gap-1.5 text-red-500">
												<CircleAlert class="mt-0.5 size-3.5 shrink-0" />
												Can only move to {hostnames.get(service.onlyToNodeId) ??
													service.onlyToNodeId} for now.
											</p>
										{/if}
										{#each service.blockers as blocker (blocker)}
											<p class="flex items-start gap-1.5 text-red-500">
												<CircleAlert class="mt-0.5 size-3.5 shrink-0" />
												{blocker}
											</p>
										{/each}
										{#each service.warnings as warning (warning)}
											<p class="flex items-start gap-1.5 text-amber-600">
												<TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
												{warning}
											</p>
										{/each}
									</td>
									<td class="px-3 py-2.5 text-right">
										{#if movableHere && target}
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
												<input
													name="targetNodeId"
													type="hidden"
													value={targetNodeId}
												/>
												<input
													name="serviceId"
													type="hidden"
													value={service.id}
												/>
												<Button
													disabled={movingId === service.id}
													size="sm"
													type="submit"
													variant="outline"
												>
													{#if movingId === service.id}
														<Spinner />
													{/if}
													Move to {target.hostname}
												</Button>
											</form>
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>
	{/if}
</div>
