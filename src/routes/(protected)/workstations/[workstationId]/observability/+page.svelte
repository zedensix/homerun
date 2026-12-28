<script lang="ts">
	import { onMount } from "svelte";

	import Meter from "#lib/components/meter.svelte";
	import Facts from "#lib/components/operations/facts.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import UsageHistory from "#lib/components/workstation/usage-history.svelte";
	import {
		workstationDiskUsage,
		workstationLiveStats,
	} from "#lib/remote/workstations.remote.js";
	import { title } from "#lib/store/title.js";
	import { formatBytes } from "#lib/ui/formatting.js";
	import { formatMb } from "#lib/ui/metrics-format.js";

	const { data } = $props();
	const ws = $derived(data.workstation);

	onMount(() => title.set(`${ws.name} · Metrics`));

	const live = $derived(workstationLiveStats(ws.id));
	const sample = $derived(live.current ?? null);
	const disk = $derived(workstationDiskUsage(ws.id));

	onMount(() => {
		const timer = setInterval(() => {
			void workstationLiveStats(ws.id).refresh();
		}, 5000);
		const diskTimer = setInterval(() => {
			void workstationDiskUsage(ws.id).refresh();
		}, 60_000);
		return () => {
			clearInterval(timer);
			clearInterval(diskTimer);
		};
	});

	const cpuCap = $derived(ws.cpuLimit ? ws.cpuLimit * 100 : null);
	const memCap = $derived(ws.memoryLimitMb ?? sample?.memLimitMb ?? null);

	const facts = $derived(
		sample
			? [
					...(cpuCap
						? []
						: [{ label: "CPU", value: `${sample.cpuPercent.toFixed(1)}%` }]),
					...(memCap
						? []
						: [{ label: "Memory", value: formatMb(sample.memUsedMb) }]),
					{ label: "Received", value: formatBytes(sample.netRxBytes) },
					{ label: "Sent", value: formatBytes(sample.netTxBytes) },
					{
						label: "Home directory",
						value: disk.ready
							? disk.current === null
								? "Couldn't measure it"
								: formatBytes(disk.current)
							: "Measuring",
					},
				]
			: [],
	);
</script>

<PageSection class="gap-5" title="Right now">
	{#if live.error}
		<p class="text-text-muted">Couldn't read the workstation's stats.</p>
	{:else if !live.ready}
		<Skeleton class="h-20 w-full" />
	{:else if !sample}
		<p class="text-text-muted">Nothing to read while it isn't running.</p>
	{:else}
		{#if cpuCap || memCap}
			<div
				class="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-x-14 gap-y-5"
			>
				{#if cpuCap}
					<Meter
						label="CPU"
						percent={(sample.cpuPercent / cpuCap) * 100}
						value="{sample.cpuPercent.toFixed(1)}% of {ws.cpuLimit} cores"
					/>
				{/if}
				{#if memCap}
					<Meter
						label="Memory"
						percent={(sample.memUsedMb / memCap) * 100}
						value="{formatMb(sample.memUsedMb)} of {formatMb(memCap)}"
					/>
				{/if}
			</div>
		{/if}
		<Facts {facts} />
	{/if}
</PageSection>

<UsageHistory workstationId={ws.id} />
