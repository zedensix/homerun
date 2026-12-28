<script lang="ts">
	import { onMount } from "svelte";

	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import Facts from "#lib/components/operations/facts.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { formatTook } from "#lib/operations/time.js";
	import { RESOURCE_LABELS } from "#lib/resource/thresholds.js";
	import { title } from "#lib/store/title.js";
	import {
		formatChange,
		formatCount,
		formatMs,
		formatPercent,
	} from "#lib/ui/metrics-format.js";

	import IncidentChart from "./incident-chart.svelte";

	const { data } = $props();

	onMount(() => title.set("Monitoring · Incident"));

	const incident = $derived(data.incident);
	const label = $derived(RESOURCE_LABELS[incident.kind]);
	const startedAt = $derived(new Date(incident.startedAt));
	const resolvedAt = $derived(
		incident.resolvedAt ? new Date(incident.resolvedAt) : null,
	);
	const lasted = $derived(
		formatTook((resolvedAt?.getTime() ?? Date.now()) - startedAt.getTime()),
	);

	const facts = $derived([
		{ label: "Machine", value: data.hostName ?? "This server" },
		{ label: "Started", value: startedAt.toLocaleString() },
		{ label: "Ended", value: resolvedAt?.toLocaleString() },
		{ label: resolvedAt ? "Lasted" : "So far", value: lasted },
		{ label: "Peak", value: `${incident.peakPercent}%` },
		{ label: "Alerts sent", value: String(incident.notifications) },
	]);

	const trafficRows = $derived.by(() => {
		const traffic = data.traffic;
		if (!traffic) {
			return [];
		}
		const { before, during, minutes } = traffic;
		const rows: {
			after: string;
			before: string;
			change: ReturnType<typeof formatChange>;
			name: string;
		}[] = [
			{
				after: formatCount(during.requests / minutes),
				before: formatCount(before.requests / minutes),
				change: formatChange(during.requests, before.requests, {
					higherIsBetter: null,
				}),
				name: "Requests a minute",
			},
			{
				after: formatMs(during.avgResponseMs),
				before: formatMs(before.avgResponseMs),
				change: formatChange(during.avgResponseMs, before.avgResponseMs, {
					higherIsBetter: false,
				}),
				name: "Average response time",
			},
			{
				after: formatPercent(during.status5xx, during.requests, 2),
				before: formatPercent(before.status5xx, before.requests, 2),
				change:
					during.requests && before.requests
						? formatChange(
								(during.status5xx / during.requests) * 100,
								(before.status5xx / before.requests) * 100,
								{ higherIsBetter: false, points: true },
							)
						: null,
				name: "Server errors (5xx)",
			},
		];
		return rows;
	});

	const CHANGE_CLASSES = {
		better: "text-ok",
		same: "text-text-muted",
		worse: "text-bad",
	} as const;
</script>

<div class="page">
	<PageHeader title="{label} past its {incident.level} limit">
		{#snippet aside()}
			<State
				label={resolvedAt ? "Over" : "Ongoing"}
				tone={resolvedAt ? "off" : incident.level === "hard" ? "bad" : "busy"}
			/>
		{/snippet}
	</PageHeader>

	<DetailColumns {facts}>
		<PageSection title="Over the incident">
			<IncidentChart
				kind={incident.kind}
				samples={incident.samples}
				threshold={data.thresholds[incident.kind]}
			/>
		</PageSection>

		<PageSection class="gap-2" title="What used the most {label.toLowerCase()}">
			{#if incident.causes.length === 0}
				<p class="text-text-muted">
					{incident.kind === "gpu"
						? "A GPU has no reading per container."
						: "Its users couldn't be read."}
				</p>
			{:else}
				<Facts
					facts={incident.causes.map((cause) => ({
						label: cause.label,
						value: cause.amount,
					}))}
				/>
			{/if}
		</PageSection>

		{#if data.traffic}
			<TableFrame
				label="How the services did, before and during"
				minWidth="28.75rem"
			>
				<thead>
					<tr>
						<th class="w-[40%]" scope="col">
							<h2 class="section-title">How the services did</h2>
						</th>
						<th class="align-bottom" scope="col">Before</th>
						<th class="align-bottom" scope="col">During</th>
						<th class="align-bottom" scope="col">Change</th>
					</tr>
				</thead>
				<tbody>
					{#each trafficRows as row (row.name)}
						<tr class="tabular-nums">
							<th scope="row"><TableName name={row.name} /></th>
							<td>{row.before}</td>
							<td>{row.after}</td>
							<td class={row.change ? CHANGE_CLASSES[row.change.direction] : ""}
								>{row.change?.text ?? ""}</td
							>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
		{/if}
	</DetailColumns>
</div>
