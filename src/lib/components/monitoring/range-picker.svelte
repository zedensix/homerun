<script lang="ts">
	import { goto, refreshAll } from "$app/navigation";
	import { page } from "$app/state";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import Segmented from "#lib/components/segmented.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import {
		CHART_RANGES,
		MONITORING_RANGES,
		type MonitoringRange,
	} from "#lib/monitoring/ranges.js";

	interface Props {
		range: MonitoringRange;
		/** The time zone the server worked in; the picker resets it to the browser's when they differ. */
		zone: string;
	}

	const { range, zone }: Props = $props();

	const longer = MONITORING_RANGES.filter(
		(candidate) => !CHART_RANGES.some((shown) => shown.id === candidate.id),
	);
	const picked = $derived(longer.find((candidate) => candidate.id === range));

	onMount(() => {
		const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
		if (browserZone && browserZone !== zone) {
			document.cookie = `tz=${encodeURIComponent(browserZone)}; path=/; max-age=31536000; samesite=lax`;
			void refreshAll();
		}
	});

	function href(id: MonitoringRange): string {
		const url = new URL(page.url.href);
		url.searchParams.set("range", id);
		return `${url.pathname}${url.search}`;
	}
</script>

<div class="flex items-center gap-1">
	<Segmented
		active={range}
		label="Time range"
		segments={[...CHART_RANGES, ...(picked ? [picked] : [])].map(
			({ id, label }) => ({ href: href(id), id, label }),
		)}
	/>
	<RowMenu class="ml-0" label="More time ranges">
		{#each longer as { id, label } (id)}
			<DropdownMenu.Item onSelect={() => goto(href(id), { reset: false })}>
				{label}
			</DropdownMenu.Item>
		{/each}
	</RowMenu>
</div>
