<script lang="ts">
	import { onMount } from "svelte";

	import Meter from "#lib/components/meter.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import ResourceInsightsDialog from "#lib/components/resource-insights-dialog.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import { getSystemStats } from "#lib/remote/system-stats.remote.js";
	import type { InsightResource } from "#lib/services/resource-insights.service.js";

	const POLL_MS = 5000;

	const stats = getSystemStats();
	const host = $derived(stats.current);

	let insightOpen = $state(false);
	let insightResource = $state<InsightResource>("cpu");

	onMount(() => {
		const timer = setInterval(() => {
			void stats.refresh();
		}, POLL_MS);
		return () => clearInterval(timer);
	});

	/** `used` as a percentage of `total`. */
	function percent(used: number, total: number): number {
		return total > 0 ? (used / total) * 100 : 0;
	}

	/** Gigabytes with one decimal, whole past thirty. */
	function gigabytes(value: number): string {
		return value >= 30 ? value.toFixed(0) : value.toFixed(1);
	}

	const meters = $derived.by(() => {
		if (!host) {
			return [];
		}
		const memory = [host.memUsedMb / 1024, host.memTotalMb / 1024] as const;
		return [
			{
				label: "CPU",
				percent: host.cpuPercent,
				resource: "cpu" as const,
				value: `${host.cpuPercent.toFixed(0)}%`,
			},
			{
				label: "Memory",
				percent: percent(...memory),
				resource: "memory" as const,
				value: `${gigabytes(memory[0])} of ${gigabytes(memory[1])} GB`,
			},
			...(host.diskUsedGb !== null && host.diskTotalGb !== null
				? [
						{
							label: "Disk",
							percent: percent(host.diskUsedGb, host.diskTotalGb),
							resource: "disk" as const,
							value: `${gigabytes(host.diskUsedGb)} of ${gigabytes(host.diskTotalGb)} GB`,
						},
					]
				: []),
			...(host.gpu
				? [
						{
							label: "GPU",
							percent: host.gpu.utilizationPercent,
							resource: null,
							value: `${host.gpu.utilizationPercent}%`,
						},
					]
				: []),
		];
	});
</script>

<div data-slot="host-resources">
	<PageSection plain class="gap-4" title="Host">
		{#if stats.error && !host}
			<p class="text-text-muted">The host's usage is unavailable right now.</p>
		{:else if !host}
			<Skeleton class="h-10 w-full" />
			<Skeleton class="h-10 w-full" />
			<Skeleton class="h-10 w-full" />
		{:else}
			{#each meters as meter (meter.label)}
				{const { resource } = $derived(meter)}
				{#if resource}
					<button
						class="hover:bg-surface-2 -mx-3 -my-2 rounded-md px-3 py-2 text-left transition-colors"
						onclick={() => {
							insightResource = resource;
							insightOpen = true;
						}}
						title="See what uses it"
						type="button"
					>
						<Meter
							label={meter.label}
							percent={meter.percent}
							value={meter.value}
						/>
					</button>
				{:else}
					<Meter
						label={meter.label}
						percent={meter.percent}
						value={meter.value}
					/>
				{/if}
			{/each}
		{/if}
	</PageSection>
</div>

<ResourceInsightsDialog resource={insightResource} bind:open={insightOpen} />
