<script lang="ts">
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import type { CrowdsecAlert } from "#lib/services/crowdsec.service.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	const { data } = $props();

	function who(alert: CrowdsecAlert): string | null {
		return [alert.country, alert.asName].filter(Boolean).join(", ") || null;
	}
</script>

<PageSection
	description="What its scenarios caught in the last 24 hours."
	title="CrowdSec alerts"
>
	{#await data.alerts}
		{#each { length: 3 }, i (i)}<Skeleton class="h-9 w-full" />{/each}
	{:then alerts}
		{#if alerts?.error}
			<p class="text-bad">{alerts.error}</p>
		{:else if !alerts?.total}
			<p class="text-text-muted">No alert in the last 24 hours.</p>
		{:else}
			<TableFrame class="max-md:hidden" label="CrowdSec alerts">
				<thead>
					<tr>
						<th class="w-[34%]" scope="col">Source</th>
						<th class="w-[36%]" scope="col">Scenario</th>
						<th class="w-[14%]" scope="col">Events</th>
						<th class="w-[16%]" scope="col">When</th>
					</tr>
				</thead>
				<tbody>
					{#each alerts.items as alert (alert.id)}
						<tr>
							<th scope="row">
								<TableName detail={who(alert)} name={alert.value} />
							</th>
							<td class="wrap-anywhere">{alert.scenario}</td>
							<td class="tabular-nums">{alert.eventsCount}</td>
							<td
								class="whitespace-nowrap"
								title={alert.at ? new Date(alert.at).toLocaleString() : ""}
								>{alert.at ? timeAgo(alert.at) : ""}</td
							>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
			<MobileList
				items={alerts.items.map((alert) => ({
					detail: alert.scenario,
					id: String(alert.id),
					name: alert.value,
					note: alert.at ? timeAgo(alert.at) : null,
				}))}
			/>
			<Pagination
				label="alerts"
				page={data.page}
				perPage={data.perPage}
				total={alerts.total}
			/>
		{/if}
	{/await}
</PageSection>
