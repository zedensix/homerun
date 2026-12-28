<script lang="ts">
	import { onMount } from "svelte";

	import Charts from "#lib/components/monitoring/charts.svelte";
	import Measures from "#lib/components/monitoring/measures.svelte";
	import RangePicker from "#lib/components/monitoring/range-picker.svelte";
	import ReplicaStats from "#lib/components/replica-stats.svelte";
	import ActivityLanes from "#lib/components/service/activity-lanes.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set(`${data.serviceLabel} · Metrics`));
</script>

<div class="xl:-mt-17 xl:self-end">
	<RangePicker range={data.monitoring.range} zone={data.zone} />
</div>

{#if data.service.dnsResolvable}
	<Charts monitoring={data.monitoring} only="traffic" />
{/if}

<Charts monitoring={data.monitoring} only="resources" />

<Measures monitoring={data.monitoring} />

{#if data.service.swarmServiceId}
	<ReplicaStats serviceId={data.service.id} />
{/if}

{#if data.activity.events.length > 0}
	<ActivityLanes events={data.activity.events} window={data.activity.window} />
{/if}
