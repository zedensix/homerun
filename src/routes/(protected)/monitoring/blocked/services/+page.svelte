<script lang="ts">
	import { resolve } from "$app/paths";
	import { ShieldBan } from "@lucide/svelte";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { title } from "#lib/store/title.js";
	import { formatPercent } from "#lib/ui/metrics-format.js";

	const { data } = $props();

	const most = $derived(Math.max(1, ...data.perService.map((row) => row.bans)));
	const total = $derived(
		data.perService.reduce((sum, row) => sum + row.bans, 0),
	);

	onMount(() => title.set("Monitoring · Blocked IPs"));
</script>

{#if data.perService.length === 0}
	<EmptyState
		icon={ShieldBan}
		subtitle="A service shows up once an address is banned for hitting its blocked paths."
		title="No bans yet"
	/>
{:else}
	<TableFrame label="Bans by service" minWidth="20rem">
		<thead>
			<tr>
				<th class="w-[34%]" scope="col">Service</th>
				<th scope="col">Banned addresses</th>
				<th class="w-[12%]" scope="col">Share</th>
			</tr>
		</thead>
		<tbody>
			{#each data.perService as row (row.serviceId)}
				<tr data-row>
					<th scope="row">
						<TableName
							href={resolve(
								"/(protected)/services/[serviceId]/observability/blocked",
								{ serviceId: row.serviceId },
							)}
							name={row.serviceName}
						/>
					</th>
					<td>
						<span class="flex items-center gap-3">
							<span class="w-10 shrink-0 tabular-nums"
								>{row.bans.toLocaleString("en-US")}</span
							>
							<span
								class="bg-text-muted block h-1.5 rounded-full"
								style:width="{(row.bans / most) * 70}%"
							></span>
						</span>
					</td>
					<td class="tabular-nums">{formatPercent(row.bans, total, 0)}</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}
