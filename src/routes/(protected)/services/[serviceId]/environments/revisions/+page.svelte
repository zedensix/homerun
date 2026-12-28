<script lang="ts">
	import { resolve } from "$app/paths";
	import { History } from "@lucide/svelte";
	import { onMount } from "svelte";

	import RollBackDialog from "#lib/components/deploy/roll-back-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { changeDetail, changeLine } from "#lib/deploy/change.js";
	import { tookLabel } from "#lib/operations/time.js";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { revisionState } from "#lib/ui/state.js";

	const { data } = $props();

	onMount(() => title.set(`${data.serviceLabel} · Deployments`));

	type Revision = (typeof data.revisions)[number];

	let picked = $state.raw<Revision | null>(null);

	const base = $derived(
		resolve("/(protected)/services/[serviceId]/environments/revisions", {
			serviceId: data.service.id,
		}),
	);
</script>

{#if data.revisions.length === 0}
	<EmptyState
		icon={History}
		subtitle="Deploy the service and each version it runs is listed here."
		title="Nothing deployed yet"
	/>
{:else}
	<TableFrame class="max-md:hidden" label="Deployments">
		<thead>
			<tr>
				<th class="w-[42%]" scope="col">Change</th>
				<th class="w-[16%]" scope="col">Status</th>
				<th class="w-[16%]" scope="col">Took</th>
				<th class="w-[14%]" scope="col">When</th>
				<th class="w-[12%]" scope="col"><span class="sr-only">Actions</span></th
				>
			</tr>
		</thead>
		<tbody>
			{#each data.revisions as revision (revision.id)}
				<tr data-row>
					<th scope="row">
						<TableName
							detail={changeDetail(revision)}
							href="{base}/{revision.id}"
							name={changeLine(revision)}
						/>
					</th>
					<td><State {...revisionState(revision)} /></td>
					<td class="whitespace-nowrap tabular-nums"
						>{tookLabel(revision.startedAt, revision.finishedAt) ?? ""}</td
					>
					<td class="whitespace-nowrap">
						<time
							datetime={revision.createdAt.toISOString()}
							title={revision.createdAt.toLocaleString()}
							>{timeAgo(revision.createdAt)}</time
						>
					</td>
					<td class="text-right">
						{#if revision.status === "failed"}
							<a
								class="text-accent font-semibold whitespace-nowrap hover:underline"
								href="{base}/{revision.id}">See why</a
							>
						{:else if revision.deployable && !revision.current}
							<button
								class="text-accent cursor-pointer font-semibold whitespace-nowrap hover:underline"
								onclick={() => (picked = revision)}
								type="button">Roll back</button
							>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
	<MobileList
		items={data.revisions.map((revision) => ({
			detail: changeDetail(revision),
			href: `${base}/${revision.id}`,
			id: revision.id,
			name: changeLine(revision),
			note: timeAgo(revision.createdAt),
			state: revisionState(revision),
		}))}
	/>
{/if}

<RollBackDialog serviceId={data.service.id} bind:revision={picked} />
