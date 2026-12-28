<script lang="ts">
	import { Button } from "@zedensix/ui/button";

	import TableFrame from "#lib/components/table/frame.svelte";
	import type { ServiceBreakdown } from "#lib/services/monitoring.service.js";
	import { formatBytes } from "#lib/ui/formatting.js";
	import {
		formatMb as mb,
		formatMs as ms,
		formatPercent as percent,
	} from "#lib/ui/metrics-format.js";

	interface Row extends ServiceBreakdown {
		context: string | null;
		href: string;
		name: string;
	}

	const { rows }: { rows: Row[] } = $props();

	const TOP = 5;

	let all = $state(false);

	const shown = $derived(all ? rows : rows.slice(0, TOP));
</script>

<div class="flex flex-col items-start gap-3">
	<TableFrame
		class="self-stretch"
		label="Busiest services"
		minWidth={all ? "46rem" : "28.75rem"}
	>
		<thead>
			<tr>
				<th class={all ? "w-[28%]" : "w-[40%]"} scope="col">
					<h2 class="section-title">Busiest services</h2>
				</th>
				<th class="align-bottom" scope="col">Requests</th>
				<th class="align-bottom" scope="col">Response</th>
				<th class="align-bottom" scope="col">Errors</th>
				{#if all}
					<th class="align-bottom" scope="col">Served</th>
					<th class="align-bottom" scope="col">CPU</th>
					<th class="align-bottom" scope="col">Memory</th>
				{/if}
			</tr>
		</thead>
		<tbody>
			{#each shown as row (row.serviceId)}
				<tr class="tabular-nums" data-row>
					<th scope="row">
						<a
							class="text-text font-semibold"
							href={row.href}
							title={row.context ?? undefined}>{row.name}</a
						>
					</th>
					<td>{row.requests.toLocaleString("en-US")}</td>
					<td>{row.requests ? ms(row.avgResponseMs) : ""}</td>
					<td
						>{row.requests
							? percent(row.status4xx + row.status5xx, row.requests)
							: ""}</td
					>
					{#if all}
						<td>{formatBytes(row.bytesOut)}</td>
						<td
							>{row.avgCpuPercent === null
								? ""
								: `${row.avgCpuPercent.toFixed(1)}%`}</td
						>
						<td>{row.avgMemUsedMb === null ? "" : mb(row.avgMemUsedMb)}</td>
					{/if}
				</tr>
			{:else}
				<tr>
					<td class="text-text-muted" colspan="4">No services yet.</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
	{#if rows.length > 0}
		<Button
			class="text-text-muted -ml-3"
			onclick={() => (all = !all)}
			variant="ghost"
		>
			{all ? "Show the busiest" : `Compare all ${rows.length} services`}
		</Button>
	{/if}
</div>
