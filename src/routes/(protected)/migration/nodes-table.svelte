<script lang="ts">
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import type { MigrationOverview } from "#lib/services/node-migration.service.js";

	const { localNodeId, nodes, services }: MigrationOverview = $props();

	const running = $derived(
		new Map(
			nodes.map((node) => [
				node.id,
				services.filter((service) => service.nodeIds.includes(node.id)).length,
			]),
		),
	);
</script>

<TableFrame label="Machines" minWidth="32rem">
	<thead>
		<tr>
			<th class="w-[40%]">Machine</th>
			<th class="w-[24%]">Role</th>
			<th class="w-[18%]">Status</th>
			<th class="w-[18%]">Services</th>
		</tr>
	</thead>
	<tbody>
		{#each nodes as node (node.id)}
			<tr>
				<th scope="row">
					<TableName
						detail={node.id === localNodeId
							? `${node.address}, runs Homerun`
							: node.address}
						name={node.hostname}
					/>
				</th>
				<td>{node.role}{node.leader ? " (leader)" : ""}</td>
				<td>
					<State
						label={node.state === "ready" ? "Ready" : node.state}
						tone={node.state === "ready" ? "ok" : "bad"}
					/>
				</td>
				<td class="tabular-nums">{running.get(node.id) ?? 0}</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>
