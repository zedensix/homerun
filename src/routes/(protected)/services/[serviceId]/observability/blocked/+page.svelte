<script lang="ts">
	import { resolve } from "$app/paths";
	import { ShieldBan } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { title } from "#lib/store/title.js";
	import { formatBytes, timeAgo } from "#lib/ui/formatting.js";
	import type { StateLook } from "#lib/ui/state.js";

	const { data } = $props();

	onMount(() => title.set(`${data.serviceLabel} · Blocked IPs`));

	const securityHref = $derived(
		`${resolve("/(protected)/services/[serviceId]/security", { serviceId: data.service.id })}#blocked-paths`,
	);
	const blocking = $derived(data.blockedPaths.length > 0);
	const { summary } = $derived(data);
	const facts = $derived([
		{ label: "Addresses", value: summary.addresses.toLocaleString("en-US") },
		{ label: "Requests", value: summary.requests.toLocaleString("en-US") },
		{
			label: "Asked for most",
			mono: true,
			value: summary.topPattern?.pattern,
		},
		{
			label: "Got a fake answer",
			value: data.baiting
				? summary.baitResponses.toLocaleString("en-US")
				: "Off",
		},
		{
			label: "Fake data served",
			value: summary.baitBytes > 0 ? formatBytes(summary.baitBytes) : null,
		},
	]);

	const look = (banned: boolean): StateLook =>
		banned
			? { label: "Banned", tone: "bad" }
			: { label: "Turned away", tone: "off" };
</script>

{#if data.addresses.length === 0}
	<EmptyState
		icon={ShieldBan}
		subtitle={blocking
			? "Addresses that ask for this service's blocked paths show up here."
			: "This service blocks no paths, so everyone gets through."}
		title="Nobody turned away"
	>
		{#if !blocking}
			<Button href={securityHref} variant="outline">Add blocked paths</Button>
		{/if}
	</EmptyState>
{:else}
	<DetailColumns {facts} title="Last {data.statsDays} days">
		<div class="flex flex-col gap-5">
			<p class="text-text-muted">
				{#if blocking}
					Who asked for a blocked path, latest first.
				{:else}
					This service no longer blocks any path.
				{/if}
				<a class="text-accent font-semibold hover:underline" href={securityHref}
					>Blocked paths</a
				>{#if data.canManageBans}{" "}and
					<a
						class="text-accent font-semibold hover:underline"
						href={resolve("/(protected)/monitoring/blocked")}>bans</a
					>{/if}
			</p>
			<TableFrame class="max-md:hidden" label="Blocked addresses">
				<thead>
					<tr>
						<th class="w-[26%]" scope="col">Address</th>
						<th class="w-[18%]" scope="col">Status</th>
						<th class="w-[12%]" scope="col">Requests</th>
						<th class="w-[28%]" scope="col">Last asked for</th>
						<th class="w-[16%]" scope="col">Last seen</th>
					</tr>
				</thead>
				<tbody>
					{#each data.addresses as address (address.ip)}
						<tr>
							<th scope="row"><TableName name={address.ip} /></th>
							<td><State {...look(address.banned)} /></td>
							<td class="tabular-nums">{address.hits}</td>
							<td class="wrap-anywhere">{address.path ?? ""}</td>
							<td
								class="whitespace-nowrap"
								title={new Date(address.lastAt).toLocaleString()}
								>{timeAgo(address.lastAt)}</td
							>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
			<MobileList
				items={data.addresses.map((address) => ({
					detail: address.path,
					id: address.ip,
					name: address.ip,
					note: timeAgo(address.lastAt),
					state: look(address.banned),
				}))}
			/>
		</div>
	</DetailColumns>
{/if}
