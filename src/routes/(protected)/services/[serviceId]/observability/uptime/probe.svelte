<script lang="ts" module>
	export interface Beat {
		checkedAt: Date;
		detail: string | null;
		id: string;
		latencyMs: number | null;
		ok: boolean;
		target: string | null;
	}
</script>

<script lang="ts">
	import AreaChart from "#lib/components/chart/area.svelte";
	import HeartbeatStrip from "#lib/components/heartbeat-strip.svelte";
	import State from "#lib/components/status/state.svelte";
	import { timeAgo } from "#lib/ui/formatting.js";
	import {
		clockTime,
		formatMs,
		formatPercent,
	} from "#lib/ui/metrics-format.js";

	interface Props {
		beats: Beat[];
		/** What to try when it doesn't answer. */
		hints: string[];
		/** Why it isn't checked from here, when it isn't. */
		skipped?: string | null;
		title: string;
	}

	const { beats, hints, skipped = null, title }: Props = $props();

	const latest = $derived(beats.at(-1));
	const up = $derived(beats.filter((beat) => beat.ok).length);
	const points = $derived(
		beats.map((beat) => ({
			at: new Date(beat.checkedAt).getTime(),
			value: beat.ok ? beat.latencyMs : null,
		})),
	);
	const DAY = 86_400_000;
	const spansDays = $derived(
		(points.at(-1)?.at ?? 0) - (points[0]?.at ?? 0) > DAY,
	);
	const when = (at: number) =>
		spansDays
			? new Date(at).toLocaleDateString("en-US", {
					day: "numeric",
					month: "short",
				})
			: clockTime(at);
	const drawn = $derived(
		points.filter((point) => point.value !== null).length > 1,
	);
	const facts = $derived(
		latest
			? [
					latest.target,
					latest.ok
						? latest.latencyMs === null
							? null
							: formatMs(latest.latencyMs)
						: latest.detail?.replace(/\.$/, ""),
					timeAgo(latest.checkedAt),
				].filter(Boolean)
			: [],
	);
</script>

<section class="flex min-w-0 flex-col gap-5">
	<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
		<h2 class="section-title">
			{title}
			{#if beats.length > 0 && !skipped}
				<span class="text-text-muted ml-2 text-sm font-medium"
					>{formatPercent(up, beats.length, 0)} of the last {beats.length}
					{beats.length === 1 ? "check" : "checks"}</span
				>
			{/if}
		</h2>
		{#if !skipped && latest}
			<State
				label={latest.ok ? "Answering" : "Not answering"}
				tone={latest.ok ? "ok" : "bad"}
			/>
		{/if}
	</div>

	{#if skipped}
		<p class="text-text-muted">{skipped}</p>
	{:else if !latest}
		<p class="text-text-muted">The first check runs within a minute.</p>
	{:else}
		{#if drawn}
			<AreaChart
				format={(value) => (value === 0 ? "0" : formatMs(value))}
				height={180}
				label="{title}: answer time of each check"
				{points}
				tickLabel={when}
				ticks={2}
				tip={(point) =>
					`${spansDays ? `${when(point.at)}, ` : ""}${clockTime(point.at)}, ${point.value === null ? "no answer" : formatMs(point.value)}`}
				wideScale
			/>
		{/if}
		<div class="flex flex-col gap-2">
			<HeartbeatStrip {beats} />
			<p class="text-text-subtle text-xs wrap-anywhere">{facts.join(", ")}</p>
		</div>
		{#if !latest.ok}
			<div class="flex flex-col gap-1">
				<p class="text-text font-semibold">What to check</p>
				<ul class="text-text-muted flex list-disc flex-col gap-1 pl-4">
					{#each hints as hint (hint)}<li>{hint}</li>{/each}
				</ul>
			</div>
		{/if}
	{/if}
</section>
