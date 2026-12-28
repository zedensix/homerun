<script lang="ts">
	import { onMount } from "svelte";

	import ErrorBoundary from "#lib/components/error/boundary.svelte";
	import BusiestServices from "#lib/components/monitoring/busiest-services.svelte";
	import Charts from "#lib/components/monitoring/charts.svelte";
	import Measures from "#lib/components/monitoring/measures.svelte";
	import RangePicker from "#lib/components/monitoring/range-picker.svelte";
	import HostUsage from "#lib/components/overview/host.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Monitoring"));
</script>

<RangePicker range={data.monitoring.range} zone={data.zone} />

<Charts monitoring={data.monitoring} only="traffic" />

<div class="flex flex-wrap gap-x-16 gap-y-10">
	<div class="min-w-0 flex-[999_1_420px]">
		<BusiestServices rows={data.breakdown} />
	</div>
	<div class="min-w-0 flex-[1_1_280px]">
		<ErrorBoundary title="Host resources didn't load.">
			<HostUsage />
		</ErrorBoundary>
	</div>
</div>

<Charts monitoring={data.monitoring} only="resources" />

<Measures monitoring={data.monitoring} />
