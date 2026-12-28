<script lang="ts">
	import { Ban } from "@lucide/svelte";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	import BansTable from "./bans-table.svelte";

	const { data } = $props();

	onMount(() => title.set("Monitoring · Blocked IPs"));
</script>

{#if data.bans.length === 0 && !data.searching}
	<EmptyState
		icon={Ban}
		subtitle="Addresses that keep asking for blocked paths show up here."
		title="Nobody is banned"
	/>
{:else}
	<div class="flex flex-col gap-5">
		<EntityToolbar placeholder="Filter by address, host or reason" />
		{#if data.bans.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{:else}
			<BansTable bans={data.bans} smtpEnabled={data.smtpEnabled} />
			<Pagination
				label="bans"
				page={data.page}
				perPage={data.perPage}
				total={data.total}
			/>
		{/if}
	</div>
{/if}

{#if data.counting.length > 0}
	<PageSection
		description="{data.ipBans.threshold} requests in {data.ipBans
			.windowMinutes} minutes get an address banned."
		title="Close to a ban"
	>
		<TableFrame label="Close to a ban" minWidth="32rem">
			<thead>
				<tr>
					<th class="w-[34%]" scope="col">Address</th>
					<th class="w-[16%]" scope="col">Requests</th>
					<th class="w-[34%]" scope="col">Last asked for</th>
					<th class="w-[16%]" scope="col">Last seen</th>
				</tr>
			</thead>
			<tbody>
				{#each data.counting as address (address.ip)}
					<tr>
						<th scope="row">
							<TableName detail={address.userAgent} name={address.ip} />
						</th>
						<td class="tabular-nums"
							>{address.hits} of {data.ipBans.threshold}</td
						>
						<td class="wrap-anywhere"
							>{address.host ?? ""}{address.path ?? ""}</td
						>
						<td
							class="whitespace-nowrap"
							title={new Date(address.lastAt).toLocaleString()}
							>{timeAgo(address.lastAt)}</td
						>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	</PageSection>
{/if}
