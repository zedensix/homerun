<script lang="ts">
	import { onMount } from "svelte";

	import Skeleton from "#lib/components/skeleton.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { getReplicaStats } from "#lib/remote/stats.remote.js";
	import { formatBytes } from "#lib/ui/formatting.js";
	import type { StateLook } from "#lib/ui/state.js";

	const POLL_MS = 5000;

	const { serviceId }: { serviceId: string } = $props();

	const replicas = $derived(getReplicaStats(serviceId));

	onMount(() => {
		const timer = setInterval(() => {
			void replicas.refresh();
		}, POLL_MS);
		return () => clearInterval(timer);
	});

	const TONES: Record<string, StateLook["tone"]> = {
		failed: "bad",
		rejected: "bad",
		running: "ok",
	};

	function look(state: string): StateLook {
		return {
			label: state.charAt(0).toUpperCase() + state.slice(1),
			tone: TONES[state] ?? "busy",
		};
	}
</script>

<section class="flex min-w-0 flex-col gap-2">
	{#if replicas.error || (replicas.ready && replicas.current.length === 0)}
		<h2 class="section-title">Replicas</h2>
		<p class="text-text-muted">
			{replicas.error ? "They didn't load." : "None is scheduled right now."}
		</p>
	{:else if !replicas.ready}
		<h2 class="section-title">Replicas</h2>
		<Skeleton class="h-24 w-full" />
	{:else}
		<TableFrame label="Replicas">
			<thead>
				<tr>
					<th class="w-[34%]" scope="col"
						><h2 class="section-title">Replicas</h2></th
					>
					<th class="align-bottom" scope="col">Status</th>
					<th class="align-bottom" scope="col">CPU</th>
					<th class="align-bottom" scope="col">Memory</th>
					<th class="align-bottom" scope="col">Traffic</th>
				</tr>
			</thead>
			<tbody>
				{#each replicas.current as replica (replica.taskId)}
					<tr>
						<th scope="row">
							<TableName
								detail={replica.local ? "This server" : replica.node}
								name="Replica {replica.slot ?? replica.taskId.slice(0, 7)}"
							/>
						</th>
						<td title={replica.error}><State {...look(replica.state)} /></td>
						{#if replica.sample}
							<td class="tabular-nums"
								>{replica.sample.cpuPercent.toFixed(1)}%</td
							>
							<td class="tabular-nums"
								>{formatBytes(replica.sample.memUsedMb * 1024 * 1024)}</td
							>
							<td class="tabular-nums"
								>{formatBytes(
									replica.sample.netRxBytes + replica.sample.netTxBytes,
								)}</td
							>
						{:else}
							<td class="text-text-subtle" colspan="3"
								>{replica.local
									? "Not running"
									: "Measured on its own server only"}</td
							>
						{/if}
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</section>
