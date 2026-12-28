<script lang="ts" module>
	export interface WorkstationRow {
		desiredState: "running" | "stopped";
		gitBranch: string | null;
		gitUrl: string | null;
		hostName: string;
		id: string;
		image: string;
		lastError: string | null;
		lastRanAt: Date | null;
		name: string;
		remoteHostId: string | null;
		url: string;
	}
</script>

<script lang="ts">
	import { resolve } from "$app/paths";
	import {
		ChartLine,
		Play,
		ScrollText,
		Settings,
		Square,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount, tick } from "svelte";

	import Mark from "#lib/components/mark.svelte";
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { getWorkstationUsage } from "#lib/remote/stats.remote.js";
	import { workstationStatus } from "#lib/remote/workstations.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { formatMb } from "#lib/ui/metrics-format.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import {
		storedWorkstationState,
		workstationSource,
	} from "#lib/workstation/rows.js";

	const { workstations }: { workstations: WorkstationRow[] } = $props();

	const usage = $derived(getWorkstationUsage().current ?? {});

	onMount(() => {
		const timer = setInterval(() => {
			void getWorkstationUsage().refresh();
		}, 30_000);
		return () => clearInterval(timer);
	});

	let action = $state<"start" | "stop">("start");
	let target = $state("");
	let form = $state<HTMLFormElement>();

	const byId = $derived(new Map(workstations.map((ws) => [ws.id, ws])));

	async function run(kind: "start" | "stop", id: string) {
		action = kind;
		target = id;
		await tick();
		form?.requestSubmit();
	}

	function href(id: string): string {
		return resolve("/(protected)/workstations/[workstationId]", {
			workstationId: id,
		});
	}

	/** Where its IDE opens: a remote host without a route here answers on its own port, which only the live status knows. */
	function ideUrl(ws: WorkstationRow): string {
		return (
			(ws.remoteHostId ? workstationStatus(ws.id).current?.url : null) ?? ws.url
		);
	}

	function lastRan(ws: WorkstationRow): string {
		if (ws.desiredState === "running") {
			return "now";
		}
		return ws.lastRanAt ? timeAgo(ws.lastRanAt) : "Not yet";
	}

	function load(id: string): string | undefined {
		const sample = usage[id];
		return sample
			? `${sample.cpuPercent.toFixed(0)}% CPU, ${formatMb(sample.memUsedMb)} memory`
			: undefined;
	}
</script>

{#snippet controls(ws: WorkstationRow)}
	<div class="flex items-center justify-end gap-1">
		{#if ws.desiredState === "running"}
			<Button
				aria-label="Open {ws.name}"
				href={ideUrl(ws)}
				rel="noopener"
				target="_blank"
				variant="outline">Open</Button
			>
		{:else}
			<Button
				aria-label="Start {ws.name}"
				onclick={() => run("start", ws.id)}
				variant="outline">Start</Button
			>
		{/if}
		<RowMenu class="ml-0" label="Actions for {ws.name}">
			{#if ws.desiredState === "running"}
				<DropdownMenu.Item onSelect={() => run("stop", ws.id)}>
					<Square class="size-4" />Stop
				</DropdownMenu.Item>
			{:else}
				<DropdownMenu.Item onSelect={() => run("start", ws.id)}>
					<Play class="size-4" />Start
				</DropdownMenu.Item>
			{/if}
			<DropdownMenu.Separator />
			{#each [{ icon: ScrollText, label: "Logs", path: "logs" }, { icon: ChartLine, label: "Metrics", path: "observability" }, { icon: Settings, label: "Settings", path: "settings" }] as link (link.path)}
				<DropdownMenu.Item>
					{#snippet child({ props })}
						<a {...props} href="{href(ws.id)}/{link.path}"
							><link.icon class="size-4" />{link.label}</a
						>
					{/snippet}
				</DropdownMenu.Item>
			{/each}
		</RowMenu>
	</div>
{/snippet}

<TableFrame class="max-md:hidden" label="Workstations">
	<thead>
		<tr>
			<th class="w-[36%]" scope="col">Name</th>
			<th class="w-[18%]" scope="col">Status</th>
			<th class="w-[18%]" scope="col">Runs on</th>
			<th class="w-[14%]" scope="col">Last ran</th>
			<th class="w-[14%]" scope="col"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each workstations as ws (ws.id)}
			<tr data-row>
				<th scope="row">
					<TableName
						name={ws.name}
						detail={workstationSource(ws)}
						href={href(ws.id)}
					>
						{#snippet mark()}<Mark name={ws.name} />{/snippet}
					</TableName>
				</th>
				<td
					><State
						{...storedWorkstationState(ws)}
						title={ws.lastError ?? load(ws.id)}
					/></td
				>
				<td>{ws.hostName}</td>
				<td>{lastRan(ws)}</td>
				<td>{@render controls(ws)}</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>

<MobileList
	items={workstations.map((ws) => ({
		detail: workstationSource(ws),
		href: href(ws.id),
		id: ws.id,
		name: ws.name,
		note: ws.hostName,
		state: storedWorkstationState(ws),
	}))}
>
	{#snippet trailing(item)}
		{const ws = $derived(byId.get(item.id))}
		{#if ws}{@render controls(ws)}{/if}
	{/snippet}
</MobileList>

<form
	bind:this={form}
	class="hidden"
	action="?/{action}"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't change the workstation.",
			loading: "Asking its host",
			success: "Done. A start can take a minute.",
		}),
	)}
>
	<input name="workstationId" type="hidden" value={target} />
</form>
