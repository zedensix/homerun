<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { ArrowRightLeft } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as Select from "@zedensix/ui/select";
	import { Spinner } from "@zedensix/ui/spinner";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import MigrationNav from "#lib/components/settings/migration-nav.svelte";
	import SettingsShell from "#lib/components/settings/shell.svelte";
	import { ListSelection } from "#lib/list/selection.svelte.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import NodesTable from "./nodes-table.svelte";
	import ServicesTable from "./services-table.svelte";

	const { data } = $props();

	const overview = $derived(data.overview);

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

	const movable = $derived(overview.services.filter(canMove));
	const selection = new ListSelection(() => movable.map((s) => s.id));

	let moving = $state(false);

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

	function queuedMessage(
		result: { queued?: number; target?: string } | undefined,
	) {
		const count = result?.queued ?? 0;
		return `${count} ${count === 1 ? "migration" : "migrations"} to ${result?.target} queued: each service is copied while it runs, stopped for the last changes, then redeployed there.`;
	}
</script>

<SettingsShell>
	<MigrationNav
		description="Moves services and their files to another machine of the swarm. Each one stops only for the last changes, and traffic keeps coming in here."
	>
		{#snippet action()}
			<Button href={resolve("remote-hosts")} variant="outline">Machines</Button>
		{/snippet}
	</MigrationNav>

	{#if overview.nodes.length < 2}
		<EmptyState
			icon={ArrowRightLeft}
			subtitle="Join the new server first: run the installer here with --move-to=root@<new server> --gradual, then come back."
			title="No other machine to move services to"
		/>
	{:else}
		<PageSection title="Machines">
			<NodesTable
				localNodeId={overview.localNodeId}
				nodes={overview.nodes}
				services={overview.services}
			/>
		</PageSection>

		<PageSection title="Services">
			{#if overview.services.length === 0}
				<EmptyState
					icon={ArrowRightLeft}
					subtitle="Only deployed services can move."
					title="Nothing deployed yet"
				/>
			{:else}
				<form
					action="?/migrate"
					class="flex flex-wrap items-center gap-3"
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
					<label class="text-text font-semibold" for="targetNode">Move to</label
					>
					<Select.Root
						type="single"
						value={targetNodeId}
						onValueChange={(value) => {
							pickedNodeId = value;
							selection.clear();
						}}
					>
						<Select.Trigger class="w-56" id="targetNode">
							{target?.hostname ?? "Pick a machine"}
						</Select.Trigger>
						<Select.Content>
							{#each overview.nodes as node (node.id)}
								<Select.Item label={node.hostname} value={node.id} />
							{/each}
						</Select.Content>
					</Select.Root>
					<input name="targetNodeId" type="hidden" value={targetNodeId} />
					{#each selection.ids as id (id)}
						<input name="serviceId" type="hidden" value={id} />
					{/each}
					<Button
						disabled={moving || selection.count === 0 || !target}
						type="submit"
					>
						{#if moving}<Spinner />{/if}
						Move {selection.count} selected
					</Button>
				</form>
				<ServicesTable
					{canMove}
					movableCount={movable.length}
					nodes={overview.nodes}
					{queuedMessage}
					{selection}
					services={overview.services}
					{target}
				/>
			{/if}
		</PageSection>
	{/if}
</SettingsShell>
