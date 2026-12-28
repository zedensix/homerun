<script lang="ts">
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { monitoringChanges } from "#lib/monitoring/changes.js";
	import type { MonitoringSummary } from "#lib/services/monitoring.service.js";
	import { formatBytes } from "#lib/ui/formatting.js";
	import { formatMs, formatPercent } from "#lib/ui/metrics-format.js";

	const { monitoring }: { monitoring: MonitoringSummary } = $props();

	const TONES = {
		better: "text-ok",
		same: "text-text-muted",
		worse: "text-bad",
	} as const;

	const { availability, traffic } = $derived(monitoring);
	const changes = $derived(monitoringChanges(monitoring));

	function checks(kind: "external" | "internal"): string {
		const { avgLatencyMs, checks: total } = availability[kind];
		return total
			? `${total.toLocaleString("en-US")} checks, ${formatMs(avgLatencyMs)} on average`
			: "No checks in this range";
	}

	const rows = $derived([
		{
			change: changes.errorRate,
			detail: `${traffic.status5xx.toLocaleString("en-US")} server, ${traffic.status4xx.toLocaleString("en-US")} client`,
			label: "Error rate",
			value: formatPercent(
				traffic.status4xx + traffic.status5xx,
				traffic.requests,
			),
		},
		{
			change: changes.bandwidth,
			detail: `${formatBytes(traffic.bytesIn)} received`,
			label: "Data served",
			value: formatBytes(traffic.bytesOut),
		},
		{
			change: changes.uptimePublic,
			detail: checks("external"),
			label: "Uptime from outside",
			value: formatPercent(
				availability.external.ok,
				availability.external.checks,
				2,
			),
		},
		{
			change: changes.uptimeNetwork,
			detail: checks("internal"),
			label: "Uptime on the network",
			value: formatPercent(
				availability.internal.ok,
				availability.internal.checks,
				2,
			),
		},
	]);
</script>

<TableFrame label="Errors and uptime">
	<thead>
		<tr>
			<th class="w-[30%]" scope="col">
				<h2 class="section-title">Errors and uptime</h2>
			</th>
			<th class="w-[18%] align-bottom" scope="col">Now</th>
			<th class="w-[18%] align-bottom" scope="col">Change</th>
			<th class="align-bottom" scope="col"
				><span class="sr-only">Details</span></th
			>
		</tr>
	</thead>
	<tbody>
		{#each rows as row (row.label)}
			<tr>
				<th scope="row"><TableName name={row.label} /></th>
				<td class="tabular-nums">{row.value}</td>
				<td
					class="tabular-nums {TONES[row.change?.direction ?? 'same']}"
					title={monitoring.previous?.label}>{row.change?.text ?? ""}</td
				>
				<td>{row.detail}</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>
