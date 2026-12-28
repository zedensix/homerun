<script lang="ts" module>
	export interface AreaPoint {
		/** Epoch milliseconds. */
		at: number;
		value: number | null;
	}
</script>

<script lang="ts">
	import { ChartHover } from "#lib/ui/chart-hover.svelte.js";

	interface Props {
		/** The scale's labels, top to bottom. */
		format: (value: number) => string;
		height?: number;
		label: string;
		/** The scale's top; the highest value, rounded up, when unset. */
		max?: number;
		points: AreaPoint[];
		/** What the tooltip says for the hovered point. */
		tip: (point: AreaPoint) => string;
		tickLabel: (at: number) => string;
		ticks?: number;
		wideScale?: boolean;
	}

	const {
		format,
		height = 200,
		label,
		max,
		points,
		tip,
		tickLabel,
		ticks = 3,
		wideScale = false,
	}: Props = $props();

	/** The next round number at or above `value`, so the scale's labels are short. */
	function niceCeil(value: number): number {
		if (value <= 0) {
			return 1;
		}
		const power = 10 ** Math.floor(Math.log10(value));
		const step = [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find(
			(candidate) => candidate * power >= value,
		);
		return (step ?? 10) * power;
	}

	/** The scale's labels, top to bottom, when it goes up to `value`. */
	function labelsTo(value: number): string[] {
		return Array.from({ length: ticks + 1 }, (_, i) =>
			format((value * (ticks - i)) / ticks),
		);
	}

	const MAX_WIDENINGS = 40;

	const top = $derived.by(() => {
		if (max !== undefined) {
			return max;
		}
		let step = niceCeil(
			Math.max(0, ...points.map((point) => point.value ?? 0)) / ticks,
		);
		for (let i = 0; i < MAX_WIDENINGS; i++) {
			if (new Set(labelsTo(step * ticks)).size > ticks) {
				break;
			}
			step = niceCeil(step * 1.01);
		}
		return step * ticks;
	});
	const from = $derived(points[0]?.at ?? 0);
	const span = $derived(Math.max(1, (points.at(-1)?.at ?? 1) - from));
	const plotted = $derived(
		points.map((point) => ({
			x: ((point.at - from) / span) * 1000,
			y: point.value === null ? null : 200 * (1 - point.value / top),
		})),
	);

	const paths = $derived.by(() => {
		let line = "";
		let area = "";
		let start: number | null = null;
		let last: { x: number; y: number } | null = null;
		const close = () => {
			if (last && start !== null) {
				area += ` L${last.x} 200 L${start} 200 Z`;
			}
			start = null;
			last = null;
		};
		for (const { x, y } of plotted) {
			if (y === null) {
				close();
				continue;
			}
			const mid = last ? (last.x + x) / 2 : x;
			const step: string = last
				? ` C${mid} ${last.y} ${mid} ${y} ${x} ${y}`
				: ` M${x} ${y}`;
			line += step;
			area += step;
			start ??= x;
			last = { x, y };
		}
		close();
		return { area, line };
	});

	const scale = $derived(labelsTo(top));

	const HOUR = 3_600_000;
	const STEPS = [
		HOUR / 60,
		HOUR / 12,
		HOUR / 6,
		HOUR / 4,
		HOUR / 2,
		HOUR,
		2 * HOUR,
		4 * HOUR,
		6 * HOUR,
		12 * HOUR,
		24 * HOUR,
		48 * HOUR,
		5 * 24 * HOUR,
		7 * 24 * HOUR,
	];
	const MAX_LABELS = 7;
	const EDGE = 3;

	const hours = $derived.by(() => {
		const step =
			STEPS.find((candidate) => span / candidate <= MAX_LABELS) ??
			span / (MAX_LABELS - 1);
		const zone = new Date(from).getTimezoneOffset() * 60_000;
		const labels: { at: number; left: number }[] = [];
		let at = Math.ceil((from - zone) / step) * step + zone;
		for (; at <= from + span; at += step) {
			const left = ((at - from) / span) * 100;
			if (left >= EDGE && left <= 100 - EDGE) {
				labels.push({ at, left });
			}
		}
		return labels;
	});

	const hover = new ChartHover(() => points.length, true);
	const latest = $derived(
		points.findLastIndex((point) => point.value !== null),
	);
	const shown = $derived(hover.index ?? latest);
	const current = $derived(points[shown]);
	const left = $derived((plotted[shown]?.x ?? 0) / 10);
</script>

<div
	class="grid gap-x-2 gap-y-2.5 {wideScale
		? 'grid-cols-[3.5rem_minmax(0,1fr)]'
		: 'grid-cols-[2.25rem_minmax(0,1fr)]'}"
>
	<div class="text-text-subtle -my-2.25 flex flex-col justify-between text-xs">
		{#each scale as step, i (i)}<span>{step}</span>{/each}
	</div>
	<div
		class="relative touch-pan-y outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
		aria-label={label}
		aria-valuemax={Math.max(0, points.length - 1)}
		aria-valuemin={0}
		aria-valuenow={Math.max(0, shown)}
		aria-valuetext={current ? tip(current) : "No data"}
		onblur={hover.clear}
		onkeydown={hover.key}
		onpointerdown={hover.track}
		onpointerleave={hover.leave}
		onpointermove={hover.track}
		role="slider"
		style:height="{height}px"
		tabindex="0"
		bind:clientWidth={hover.width}
	>
		<div class="absolute inset-0 flex flex-col justify-between">
			{#each scale as _, i (i)}<div class="bg-border h-px"></div>{/each}
		</div>
		<svg
			class="absolute inset-0 block size-full overflow-visible"
			aria-hidden="true"
			preserveAspectRatio="none"
			viewBox="0 0 1000 200"
		>
			<path d={paths.area} fill="var(--color-area)" />
			<path
				d={paths.line}
				fill="none"
				stroke="var(--color-accent)"
				stroke-linejoin="round"
				stroke-width="2"
				vector-effect="non-scaling-stroke"
			/>
		</svg>
		{#if current && current.value !== null}
			<div
				class="bg-border-light absolute inset-y-0 w-px"
				style:left="{left}%"
			></div>
			<div
				class="bg-accent ring-bg absolute -mt-1.25 -ml-1.25 size-2.5 rounded-full ring-2"
				style:left="{left}%"
				style:top="{(plotted[shown]?.y ?? 0) / 2}%"
			></div>
			<div
				class="bg-text text-surface pointer-events-none absolute top-0 z-10 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap"
				style={left > 50
					? `right: calc(${100 - left}% + 12px)`
					: `left: calc(${left}% + 12px)`}
			>
				{tip(current)}
			</div>
		{/if}
	</div>
	<div></div>
	<div class="text-text-subtle relative h-4.5 text-xs">
		{#each hours as hour, i (hour.at)}
			<span
				class="absolute -translate-x-1/2 whitespace-nowrap {i % 2 === 1
					? 'max-md:hidden'
					: ''}"
				style:left="{hour.left}%">{tickLabel(hour.at)}</span
			>
		{/each}
	</div>
</div>
