<script lang="ts">
	import AreaChart, { type AreaPoint } from "#lib/components/chart/area.svelte";
	import {
		mergeResources,
		mergeTraffic,
	} from "#lib/monitoring/chart-points.js";
	import type { MonitoringSummary } from "#lib/services/monitoring.service.js";
	import {
		clockTime,
		formatMb,
		formatMs,
		shortCount,
	} from "#lib/ui/metrics-format.js";

	interface Props {
		monitoring: MonitoringSummary;
		/** Requests and response time, or CPU and memory. */
		only: "resources" | "traffic";
	}

	interface Chart {
		empty: string;
		format: (value: number) => string;
		note: string | null;
		points: AreaPoint[];
		tip: (value: number) => string;
		title: string;
		/** The scale's top, when the unit has one. */
		max?: number;
	}

	const { monitoring, only }: Props = $props();

	const PERIODS: Record<MonitoringSummary["range"], string> = {
		all: "in all",
		day: "in 24 hours",
		month: "in 30 days",
		today: "today",
		week: "in 7 days",
		year: "in 12 months",
	};

	const { resources, traffic } = $derived(monitoring);

	function series<T extends { at: Date }>(
		rows: T[],
		value: (row: T) => number | null,
	): AreaPoint[] {
		return rows.map((row) => ({
			at: new Date(row.at).getTime(),
			value: value(row),
		}));
	}

	const charts = $derived.by((): Chart[] =>
		only === "traffic"
			? [
					{
						empty: "No requests in this range.",
						format: shortCount,
						note: `${traffic.requests.toLocaleString("en-US")} ${PERIODS[monitoring.range]}`,
						points: series(
							mergeTraffic(monitoring.trafficSeries),
							(row) => row.requests,
						),
						tip: (value) => value.toLocaleString("en-US"),
						title: "Requests",
					},
					{
						empty: "No requests in this range.",
						format: (value) =>
							value === 0
								? "0"
								: value >= 1000
									? `${Number((value / 1000).toFixed(1))} s`
									: `${Number(value.toFixed(value < 10 ? 1 : 0))} ms`,
						note:
							traffic.avgResponseMs === null
								? null
								: `${formatMs(traffic.avgResponseMs)} on average`,
						points: series(
							mergeTraffic(monitoring.trafficSeries),
							(row) => row.avgResponseMs,
						),
						tip: formatMs,
						title: "Response time",
					},
				]
			: [
					{
						empty: "No readings in this range.",
						format: (value) => `${Number(value.toFixed(1))}%`,
						note:
							resources.avgCpuPercent === null
								? null
								: `${resources.avgCpuPercent.toFixed(0)}% on average, ${(resources.peakCpuPercent ?? 0).toFixed(0)}% at most`,
						points: series(
							mergeResources(monitoring.resourceSeries),
							(row) => row.cpuPercent,
						),
						tip: (value) => `${value.toFixed(1)}%`,
						title: "CPU",
					},
					{
						empty: "No readings in this range.",
						format: (value) =>
							value === 0
								? "0"
								: value >= 1024
									? `${(value / 1024).toFixed(1)} GB`
									: `${Math.round(value)} MB`,
						max: resources.memLimitMb ?? undefined,
						note:
							resources.avgMemUsedMb === null
								? null
								: `${formatMb(resources.avgMemUsedMb)} on average, ${formatMb(resources.peakMemUsedMb)} at most`,
						points: series(
							mergeResources(monitoring.resourceSeries),
							(row) => row.memUsedMb,
						),
						tip: formatMb,
						title: "Memory",
					},
				],
	);

	const spansDays = $derived(monitoring.spanSeconds > 2 * 86_400);

	function day(at: number): string {
		return new Date(at).toLocaleDateString("en-US", {
			day: "numeric",
			month: "short",
		});
	}

	function moment(at: number): string {
		if (monitoring.bucketSeconds >= 86_400) {
			return day(at);
		}
		return spansDays ? `${day(at)}, ${clockTime(at)}` : clockTime(at);
	}
</script>

<div
	class="grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] gap-x-14 gap-y-11"
>
	{#each charts as chart (chart.title)}
		<section class="flex min-w-0 flex-col gap-5.5">
			<div class="flex flex-wrap items-baseline gap-x-2.5">
				<h2 class="section-title">{chart.title}</h2>
				{#if chart.note}<span class="text-text-muted">{chart.note}</span>{/if}
			</div>
			{#if chart.points.some((point) => point.value !== null)}
				<AreaChart
					format={chart.format}
					height={180}
					label="{chart.title} {PERIODS[monitoring.range]}"
					max={chart.max}
					points={chart.points}
					tickLabel={spansDays ? day : clockTime}
					ticks={2}
					tip={(point) => `${moment(point.at)}, ${chart.tip(point.value ?? 0)}`}
					wideScale
				/>
			{:else}
				<p class="text-text-muted">{chart.empty}</p>
			{/if}
		</section>
	{/each}
</div>
