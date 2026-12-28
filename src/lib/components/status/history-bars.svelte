<script lang="ts">
	import type { HistoryDay } from "#lib/status/history.js";

	const { days }: { days: HistoryDay[] } = $props();

	const STEP = 5;
	const outages = $derived(days.filter((day) => day.outage).length);

	function describe(day: HistoryDay): string {
		const date = new Date(`${day.day}T00:00:00Z`).toLocaleDateString(
			undefined,
			{ day: "numeric", month: "short", timeZone: "UTC" },
		);
		if (!day.probed) {
			return `${date}, not probed`;
		}
		return `${date}, ${day.outage ? "had an outage" : "up"}`;
	}
</script>

<svg
	class="block w-full max-w-115"
	aria-label="Last {days.length} days, {outages} with an outage"
	height="24"
	preserveAspectRatio="none"
	role="img"
	viewBox="0 0 {days.length * STEP - 2} 24"
>
	{#each days as day, index (day.day)}
		<rect
			class={day.outage
				? "fill-bad"
				: day.probed
					? "fill-border-light"
					: "fill-surface-3"}
			height="24"
			width="3"
			x={index * STEP}
		>
			<title>{describe(day)}</title>
		</rect>
	{/each}
</svg>
