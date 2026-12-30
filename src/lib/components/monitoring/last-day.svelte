<script lang="ts">
	import AreaChart, { type AreaPoint } from "#lib/components/chart/area.svelte";
	import { monitoringChanges } from "#lib/monitoring/changes.js";
	import type { MonitoringSummary } from "#lib/services/monitoring.service.js";
	import {
		type Change,
		clockTime,
		formatMs,
		formatPercent,
		shortCount,
	} from "#lib/ui/metrics-format.js";

	type MetricId = "cpu" | "errors" | "requests" | "response";

	interface Props {
		/** Where longer periods are, linked from the heading. */
		href?: string;
		monitoring: MonitoringSummary;
		/** The readings offered, in order. */
		show?: MetricId[];
	}

	const {
		href,
		monitoring,
		show = ["requests", "response", "errors", "cpu"],
	}: Props = $props();

	interface Metric {
		/** How it moved against the day before. */
		change: Change | null | undefined;
		format: (value: number) => string;
		label: string;
		points: AreaPoint[];
		tip: (value: number) => string;
		value: string;
	}

	const HOUR_MS = 3_600_000;

	const { resources, traffic } = $derived(monitoring);
	const changes = $derived(monitoringChanges(monitoring));
	const total = $derived(traffic.requests.toLocaleString("en-US"));

	/** One point an hour out of the finer readings, without the hours cut short at either end. */
	function hourly<T extends { at: Date }>(
		rows: T[],
		value: (group: T[]) => number | null,
	): AreaPoint[] {
		const groups = Map.groupBy(
			rows,
			(row) => Math.floor(new Date(row.at).getTime() / HOUR_MS) * HOUR_MS,
		);
		return [...groups]
			.map(([at, group]) => ({ at, value: value(group) }))
			.toSorted((a, b) => a.at - b.at)
			.slice(1, -1);
	}

	function sum(values: number[]): number {
		return values.reduce((acc, value) => acc + value, 0);
	}

	const percent = (value: number) => `${Number(value.toFixed(1))}%`;

	const metrics = $derived<Record<MetricId, Metric>>({
		requests: {
			change: changes.requests,
			format: shortCount,
			label: "Requests",
			points: hourly(monitoring.trafficSeries, (group) =>
				sum(group.map((row) => row.requests)),
			),
			tip: (value) => `${value.toLocaleString("en-US")} requests`,
			value: total,
		},
		response: {
			change: changes.avgResponse,
			format: (value) => (value === 0 ? "0" : `${Math.round(value)}`),
			label: "Response",
			points: hourly(monitoring.trafficSeries, (group) => {
				const timed = group.filter((row) => row.avgResponseMs !== null);
				const weight = sum(timed.map((row) => row.requests));
				return weight
					? sum(timed.map((row) => (row.avgResponseMs ?? 0) * row.requests)) /
							weight
					: null;
			}),
			tip: formatMs,
			value: formatMs(traffic.avgResponseMs),
		},
		errors: {
			change: changes.errorRate,
			format: percent,
			label: "Error rate",
			points: hourly(monitoring.trafficSeries, (group) => {
				const requests = sum(group.map((row) => row.requests));
				return requests
					? (sum(group.map((row) => row.errors)) / requests) * 100
					: null;
			}),
			tip: (value) => `${percent(value)} errors`,
			value: formatPercent(
				traffic.status4xx + traffic.status5xx,
				traffic.requests,
			),
		},
		cpu: {
			change: changes.avgCpu,
			format: percent,
			label: "CPU",
			points: hourly(monitoring.resourceSeries, (group) => {
				const known = group
					.map((row) => row.cpuPercent)
					.filter((value) => value !== null);
				return known.length ? sum(known) / known.length : null;
			}),
			tip: percent,
			value:
				resources.avgCpuPercent === null
					? "—"
					: percent(resources.avgCpuPercent),
		},
	});

	let picked = $state<MetricId | null>(null);
	const active = $derived(
		picked ??
			(monitoring.traffic.requests > 0 || !show.includes("cpu")
				? show[0]
				: "cpu"),
	);
	const metric = $derived(metrics[active]);
	const drawn = $derived(metric.points.some((point) => point.value !== null));

	const CHANGE_TONES: Record<Change["direction"], string> = {
		better: "text-ok",
		same: "text-text-subtle",
		worse: "text-bad",
	};
</script>

{#snippet chart(height: number, ticks: number)}
	{#if drawn}
		<AreaChart
			format={metric.format}
			{height}
			label="{metric.label} in the last 24 hours, one point an hour"
			points={metric.points}
			tickLabel={clockTime}
			{ticks}
			tip={(point) => `${clockTime(point.at)}, ${metric.tip(point.value ?? 0)}`}
		/>
	{:else}
		<p class="text-text-muted">Nothing recorded in the last 24 hours.</p>
	{/if}
{/snippet}

<section class="flex min-w-0 flex-col gap-5 max-md:hidden">
	<div class="flex items-baseline justify-between gap-4">
		<h2 class="section-title">Last 24 hours</h2>
		{#if href}
			<a class="text-accent font-semibold hover:underline" {href}>Monitoring</a>
		{/if}
	</div>
	<div
		class="-mx-4 grid auto-cols-fr grid-flow-col gap-1"
		aria-label="Metric"
		role="group"
	>
		{#each show as id (id)}
			{const { change, label, value } = $derived(metrics[id])}
			{const current = $derived(id === active)}
			<button
				class="flex cursor-pointer flex-col gap-0.5 rounded-xl px-4 py-3 text-left {current
					? 'bg-surface-2 text-text'
					: 'text-text-muted hover:text-text'}"
				aria-pressed={current}
				onclick={() => (picked = id)}
				type="button"
			>
				<span class="font-semibold">{label}</span>
				<span
					class="text-[1.75rem] leading-9 font-extrabold tracking-[-0.02em] whitespace-nowrap"
					>{value}</span
				>
				{#if change}
					<span class="text-text-subtle text-xs">
						<span class="font-semibold {CHANGE_TONES[change.direction]}"
							>{change.text}</span
						>
						vs the day before
					</span>
				{/if}
			</button>
		{/each}
	</div>
	{@render chart(220, 3)}
</section>

<section class="flex min-w-0 flex-col gap-4.5 md:hidden">
	<p class="flex items-baseline gap-2">
		<span class="text-[1.75rem] leading-8.5 font-extrabold tracking-[-0.02em]"
			>{metric.value}</span
		>
		<span class="text-text-muted"
			>{active === "requests"
				? "requests in 24 hours"
				: "of a core in 24 hours"}</span
		>
	</p>
	{#if active === "requests"}
		<p class="text-text-muted -mt-3">
			{metrics.response.value} average response, {metrics.errors.value} errors
		</p>
	{/if}
	{@render chart(120, 2)}
</section>
