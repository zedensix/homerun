<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import {
		PencilLine,
		Plus,
		Server,
		Settings,
		Terminal,
		Trash2,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import ConfirmForm from "#lib/components/delivery/confirm-form.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar, {
		type FilterGroup,
	} from "#lib/components/entity/toolbar.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";

	import EnrollDialog from "./enroll-dialog.svelte";
	import SwarmNodes from "./swarm-nodes.svelte";

	const { data } = $props();

	onMount(() => title.set("Remote hosts"));

	type Host = (typeof data.hosts)[number];
	type Usage = Awaited<typeof data.usage>[string];

	const TOOLBAR_FROM = 9;

	const filters: FilterGroup[] = [
		{
			key: "kind",
			label: "Connection",
			options: [
				{ label: "Docker socket", value: "docker" },
				{ label: "Homerun Agent", value: "agent" },
			],
		},
	];

	const nodeNames = $derived(
		new Set(data.swarmNodes.map((node) => node.hostname)),
	);

	let enrollOpen = $state(false);
	let deleteHost = $state<ReturnType<typeof ConfirmForm>>();

	function hostHref(hostId: string): string {
		return resolve("/(protected)/remote-hosts/[hostId]", { hostId });
	}

	function addressOf(host: Host): string {
		return (host.kind === "agent" ? host.agentUrl : host.dockerHost) ?? "";
	}

	function memoryOf(usage: Usage): string {
		const gigabytes = (megabytes: number) =>
			(megabytes / 1024).toLocaleString("en", { maximumFractionDigits: 1 });
		return `${gigabytes(usage.memUsedMb)} of ${gigabytes(usage.memTotalMb)} GB`;
	}
</script>

{#snippet status(host: Host)}
	{const health = $derived(data.agentStatuses[host.id])}
	{#if !host.enabled}
		<State label="Disabled" tone="off" />
	{:else if host.kind === "docker"}
		<State
			label="Not checked"
			title="Homerun only checks on hosts that run its agent."
			tone="off"
		/>
	{:else if health?.reachable}
		<State label="Online" title="Agent v{health.version}" tone="ok" />
	{:else}
		<State label="Unreachable" title={health?.error ?? undefined} tone="bad" />
	{/if}
{/snippet}

{#snippet usage(host: Host, read: (usage: Usage) => string)}
	{#if host.kind === "agent" && data.agentStatuses[host.id]?.reachable}
		{#await data.usage}
			<Skeleton class="h-4 w-12" />
		{:then all}
			{all[host.id] ? read(all[host.id]) : ""}
		{/await}
	{/if}
{/snippet}

<div class="page">
	<PageHeader
		description="Other machines that build images and run workstations."
		title="Remote hosts"
	>
		{#snippet actions()}
			<RowMenu label="More actions">
				<DropdownMenu.Item onSelect={() => goto(resolve("remote-hosts/new"))}>
					<PencilLine class="size-4" />
					Register by hand
				</DropdownMenu.Item>
			</RowMenu>
			{#if data.canWrite}
				<Button onclick={() => (enrollOpen = true)}>
					<Plus class="size-4" />
					Add a server
				</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if data.total === 0 && !data.filtered}
		<EmptyState
			icon={Server}
			subtitle="Builds and workstations run on this server until you add another one."
			title="No remote hosts yet"
		/>
	{:else}
		<div class="flex flex-col gap-5">
			{#if data.filtered || data.total >= TOOLBAR_FROM}
				<EntityToolbar {filters} placeholder="Filter hosts" />
			{/if}
			{#if data.hosts.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<TableFrame label="Remote hosts">
					<thead>
						<tr>
							<th class="w-[30%]" scope="col">Host</th>
							<th class="w-[20%]" scope="col">Status</th>
							<th class="w-[12%]" scope="col">CPU</th>
							<th class="w-[18%]" scope="col">Memory</th>
							<th class="w-[14%]" scope="col">Used for</th>
							<th class="w-[6%]" scope="col"
								><span class="sr-only">Actions</span></th
							>
						</tr>
					</thead>
					<tbody>
						{#each data.hosts as host (host.id)}
							<tr data-row>
								<th scope="row">
									<TableName
										detail={addressOf(host)}
										href={hostHref(host.id)}
										name={host.name}
									/>
								</th>
								<td>{@render status(host)}</td>
								<td>
									{@render usage(
										host,
										(now) => `${Math.round(now.cpuPercent)}%`,
									)}
								</td>
								<td class="whitespace-nowrap">
									{@render usage(host, memoryOf)}
								</td>
								<td>
									Builds, workstations{nodeNames.has(host.name)
										? ", swarm node"
										: ""}
								</td>
								<td class="text-right!">
									<RowMenu label="Actions for {host.name}">
										<DropdownMenu.Item
											onSelect={() => goto(`${hostHref(host.id)}/settings`)}
										>
											<Settings class="size-4" />
											Settings
										</DropdownMenu.Item>
										<DropdownMenu.Item
											onSelect={() => deleteHost?.ask(host.id, host.name)}
											variant="destructive"
										>
											<Trash2 class="size-4" />
											Delete
										</DropdownMenu.Item>
									</RowMenu>
								</td>
							</tr>
						{/each}
					</tbody>
				</TableFrame>
				<Pagination
					label="hosts"
					page={data.page}
					perPage={data.perPage}
					total={data.total}
				/>
			{/if}
		</div>
	{/if}

	{#if data.canWrite}
		<div
			class="border-border bg-side flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border py-2.5 pr-2.5 pl-5"
		>
			<span class="font-semibold">Add a server with one command</span>
			<code
				class="text-text-muted min-w-0 flex-1 basis-60 font-mono text-[0.8125rem] wrap-anywhere"
				>{data.addCommand}</code
			>
			<Button
				aria-label="Get the command"
				onclick={() => (enrollOpen = true)}
				size="icon-sm"
				title="Get the command, with its one-time token"
				variant="ghost"
			>
				<Terminal class="size-4" />
			</Button>
		</div>
	{/if}

	<SwarmNodes enrollments={data.enrollments} nodes={data.swarmNodes} />
</div>

<EnrollDialog bind:open={enrollOpen} swarmMode={data.swarmMode} />

<ConfirmForm
	bind:this={deleteHost}
	action="?/delete"
	confirmLabel="Delete"
	description={() =>
		"Services that build on it go back to building on this server."}
	error="Couldn't delete the host."
	field="hostId"
	loading={(name) => `Deleting ${name}`}
	success="Host deleted."
	title={(name) => `Delete ${name}?`}
/>
