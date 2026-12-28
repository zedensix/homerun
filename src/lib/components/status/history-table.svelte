<script lang="ts">
	import { resolve } from "$app/paths";

	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { type ServiceHistory, uptimeLabel } from "#lib/status/history.js";
	import type { StateLook } from "#lib/ui/state.js";

	import HistoryBars from "./history-bars.svelte";

	interface TrackedService {
		/** The picked service this preview or canary came along with. */
		childOf?: string | null;
		/** The newest probe's outcome, undefined before the first one. */
		healthy?: boolean;
		id: string;
		name: string;
	}

	interface Props {
		failed: boolean;
		/** By service id, null while they load. */
		histories: Record<string, ServiceHistory> | undefined;
		label: string;
		services: TrackedService[];
	}

	const { failed, histories, label, services }: Props = $props();

	const SHOWN = 10;

	let expanded = $state(false);

	const visible = $derived(expanded ? services : services.slice(0, SHOWN));
	const names = $derived(new Map(services.map((svc) => [svc.id, svc.name])));

	function look({ healthy }: TrackedService): StateLook {
		if (healthy === undefined) {
			return { label: "Not probed yet", tone: "off" };
		}
		return healthy
			? { label: "Up", tone: "ok" }
			: { label: "Down", tone: "bad" };
	}

	function href(svc: TrackedService): string {
		return resolve("/(protected)/services/[serviceId]", { serviceId: svc.id });
	}

	function detail(svc: TrackedService): string | undefined {
		const parent = svc.childOf ? names.get(svc.childOf) : undefined;
		return parent && `With ${parent}`;
	}

	function uptime(svc: TrackedService): string {
		const share = histories?.[svc.id]?.uptime ?? null;
		return share === null ? "" : uptimeLabel(share);
	}
</script>

{#if services.length === 0}
	<p class="text-text-muted">This page shows no service yet.</p>
{:else}
	<TableFrame class="max-md:hidden" {label}>
		<thead>
			<tr>
				<th class="w-[28%]" scope="col">Service</th>
				<th class="w-[16%]" scope="col">Now</th>
				<th class="w-[42%]" scope="col">Last 60 days</th>
				<th class="w-[14%]" scope="col">Uptime</th>
			</tr>
		</thead>
		<tbody>
			{#each visible as svc (svc.id)}
				<tr data-row>
					<th scope="row">
						<TableName detail={detail(svc)} href={href(svc)} name={svc.name} />
					</th>
					<td><State {...look(svc)} /></td>
					<td>
						{#if failed}
							<span class="text-text-muted">Couldn't load the history.</span>
						{:else if histories?.[svc.id]}
							<HistoryBars days={histories[svc.id].days} />
						{:else}
							<Skeleton class="h-6 w-full max-w-115" />
						{/if}
					</td>
					<td class="tabular-nums">{uptime(svc)}</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
	<MobileList
		items={visible.map((svc) => ({
			detail: detail(svc),
			href: href(svc),
			id: svc.id,
			name: svc.name,
			note: uptime(svc),
			state: look(svc),
		}))}
	/>
	{#if services.length > SHOWN}
		<button
			class="text-accent self-start font-semibold hover:underline"
			onclick={() => {
				expanded = !expanded;
			}}
			type="button"
			>{expanded
				? "Show fewer"
				: `Show all ${services.length} services`}</button
		>
	{/if}
{/if}
