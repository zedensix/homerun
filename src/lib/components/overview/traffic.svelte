<script lang="ts">
	import AreaChart, { type AreaPoint } from "#lib/components/chart/area.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import type { MonitoringSummary } from "#lib/services/monitoring.service.js";
	import { clockTime, shortCount } from "#lib/ui/metrics-format.js";

	interface Props {
		/** The last day's monitoring couldn't be loaded. */
		failed: boolean;
		/** The last day's monitoring, unset while it loads. */
		monitoring: MonitoringSummary | undefined;
	}

	const { failed, monitoring }: Props = $props();

	const SLOT_MS = 60 * 60 * 1000;

	const points = $derived.by((): AreaPoint[] => {
		const slots = new Map<number, number>();
		for (const point of monitoring?.trafficSeries ?? []) {
			const at = Math.floor(new Date(point.at).getTime() / SLOT_MS) * SLOT_MS;
			slots.set(at, (slots.get(at) ?? 0) + point.requests);
		}
		return [...slots]
			.map(([at, value]) => ({ at, value }))
			.toSorted((a, b) => a.at - b.at)
			.slice(1, -1);
	});
	const total = $derived(monitoring?.traffic.requests ?? 0);
</script>

<section class="flex min-w-0 flex-col gap-4" data-slot="traffic">
	{#if !monitoring}
		{#if failed}
			<p class="text-text-muted">Couldn't load the last day's requests.</p>
		{:else}
			<Skeleton class="h-10 w-72" />
			<Skeleton class="h-57 w-full" />
		{/if}
	{:else}
		<p class="flex flex-wrap items-baseline gap-x-2.5">
			<span class="text-[2rem] leading-10 font-extrabold tracking-[-0.02em]"
				>{total.toLocaleString("en-US")}</span
			>
			<span class="text-text-muted"
				>{total === 1 ? "request" : "requests"} in the last 24 hours</span
			>
		</p>
		{#if total > 0}
			<AreaChart
				format={shortCount}
				label="Requests in the last 24 hours, one point an hour"
				{points}
				tickLabel={clockTime}
				tip={(point) =>
					`${clockTime(point.at)}, ${(point.value ?? 0).toLocaleString("en-US")} requests`}
			/>
		{/if}
	{/if}
</section>
