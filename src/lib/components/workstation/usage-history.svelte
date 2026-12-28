<script lang="ts">
	import { onMount } from "svelte";

	import AreaChart from "#lib/components/chart/area.svelte";
	import Segmented from "#lib/components/segmented.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import { getStatHistory } from "#lib/remote/stats.remote.js";
	import { formatBytes } from "#lib/ui/formatting.js";
	import { clockTime, formatMb } from "#lib/ui/metrics-format.js";

	const { workstationId }: { workstationId: string } = $props();

	const RANGES = [
		{ id: "live", label: "Live" },
		{ id: "hour", label: "1 hour" },
		{ id: "day", label: "24 hours" },
		{ id: "week", label: "7 days" },
		{ id: "month", label: "30 days" },
		{ id: "year", label: "1 year" },
		{ id: "all", label: "All" },
	] as const;

	type Range = (typeof RANGES)[number]["id"];

	let range = $state<Range>("day");

	const history = $derived(
		getStatHistory({ range, serviceId: null, workstationId }),
	);
	const points = $derived(history.current ?? []);

	onMount(() => {
		const timer = setInterval(() => {
			if (range === "live") {
				void getStatHistory({
					range: "live",
					serviceId: null,
					workstationId,
				}).refresh();
			}
		}, 5000);
		return () => clearInterval(timer);
	});

	const byDay = $derived(
		range !== "live" && range !== "hour" && range !== "day",
	);

	const charts = $derived([
		{
			format: (value: number) => `${Number(value.toFixed(1))}%`,
			title: "CPU",
			values: points.map((point) => point.cpuPercent),
		},
		{
			format: (value: number) => (value === 0 ? "0" : formatMb(value)),
			title: "Memory",
			values: points.map((point) => point.memUsedMb),
		},
		{
			format: (value: number) =>
				value === 0 ? "0" : `${formatBytes(value)}/s`,
			title: "Network",
			values: points.map(
				(point) => point.netRxBytesPerSec + point.netTxBytesPerSec,
			),
		},
	]);

	function day(at: number): string {
		return new Date(at).toLocaleDateString("en-US", {
			day: "numeric",
			month: "short",
		});
	}

	function moment(at: number): string {
		return byDay ? `${day(at)}, ${clockTime(at)}` : clockTime(at);
	}
</script>

<Segmented
	active={range}
	label="Time range"
	onSelect={(id) => {
		range = id as Range;
	}}
	segments={[...RANGES]}
/>

<div
	class="grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] gap-x-14 gap-y-11"
>
	{#each charts as chart (chart.title)}
		<section class="flex min-w-0 flex-col gap-5.5">
			<h2 class="section-title">{chart.title}</h2>
			{#if history.error}
				<p class="text-text-muted">Couldn't load the history.</p>
			{:else if !history.ready}
				<Skeleton class="h-45 w-full" />
			{:else if points.length > 1}
				<AreaChart
					format={chart.format}
					height={180}
					label="{chart.title} over time"
					points={points.map((point, i) => ({
						at: new Date(point.at).getTime(),
						value: chart.values[i],
					}))}
					tickLabel={byDay ? day : clockTime}
					ticks={2}
					tip={(point) =>
						`${moment(point.at)}, ${chart.format(point.value ?? 0)}`}
					wideScale
				/>
			{:else}
				<p class="text-text-muted">
					No readings in this range. They're taken every minute it runs.
				</p>
			{/if}
		</section>
	{/each}
</div>
