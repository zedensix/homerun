<script lang="ts">
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";

	import BusiestServices from "#lib/components/monitoring/busiest-services.svelte";
	import Charts from "#lib/components/monitoring/charts.svelte";
	import Measures from "#lib/components/monitoring/measures.svelte";
	import RangePicker from "#lib/components/monitoring/range-picker.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import StatusBadge from "#lib/components/status/badge.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	const { data } = $props();

	onMount(() => title.set(`${data.stack.name} · Monitoring`));
</script>

{#if data.substackCount > 0}
	<p class="text-text-muted">
		Counts the {data.substackCount === 1
			? "stack"
			: `${data.substackCount} stacks`} inside it too.
	</p>
{/if}

<RangePicker range={data.monitoring.range} zone={data.zone} />

<Charts monitoring={data.monitoring} only="traffic" />

<BusiestServices rows={data.breakdown} />

<Charts monitoring={data.monitoring} only="resources" />

<Measures monitoring={data.monitoring} />

<PageSection title="Recent deployments">
	{#if data.recentDeployments.length === 0}
		<p class="text-text-muted">Nothing deployed in this stack yet.</p>
	{:else}
		<TableFrame label="Recent deployments" minWidth="30rem">
			<thead>
				<tr>
					<th class="w-[50%]" scope="col">Service</th>
					<th class="w-[25%]" scope="col">Status</th>
					<th class="w-[25%]" scope="col">When</th>
				</tr>
			</thead>
			<tbody>
				{#each data.recentDeployments as dep (dep.id)}
					<tr data-row>
						<th scope="row">
							<a
								class="text-text font-semibold hover:underline"
								href="{resolve('services')}/{dep.serviceId}"
								>{dep.serviceName ?? "Unknown service"}</a
							>
						</th>
						<td><StatusBadge status={dep.status} /></td>
						<td>{timeAgo(dep.createdAt)}</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</PageSection>
