<script lang="ts">
	import { CircleCheck } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import DeployLogPanel from "#lib/components/deploy/log-panel.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { changeLine } from "#lib/deploy/change.js";
	import { tookLabel } from "#lib/operations/time.js";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	import LogToolbar from "../log-toolbar.svelte";

	const { data } = $props();

	onMount(() => title.set(`${data.serviceLabel} · Failed deployments`));

	let openId = $state<string | null>(null);
</script>

<div class="flex flex-col gap-5">
	<LogToolbar
		clearable={data.failedDeployments.length > 0}
		dismissal={data.dismissal}
		serviceId={data.service.id}
	/>

	{#if data.failedDeployments.length === 0}
		<EmptyState
			icon={CircleCheck}
			subtitle="A deploy that fails shows up here with its log."
			title="No failed deployments"
		/>
	{:else}
		<TableFrame label="Failed deployments, newest first">
			<thead>
				<tr>
					<th class="w-[56%]" scope="col">Change</th>
					<th class="w-[16%]" scope="col">Took</th>
					<th class="w-[16%]" scope="col">When</th>
					<th class="w-[12%]" scope="col"><span class="sr-only">Log</span></th>
				</tr>
			</thead>
			<tbody>
				{#each data.failedDeployments as deploy (deploy.id)}
					{const open = $derived(openId === deploy.id)}
					<tr class={open ? "[&>*]:border-b-0!" : ""}>
						<th scope="row">
							<TableName
								detail={deploy.errorMessage}
								name={changeLine(deploy)}
							/>
						</th>
						<td class="whitespace-nowrap tabular-nums"
							>{deploy.finishedAt
								? (tookLabel(deploy.startedAt, deploy.finishedAt) ?? "")
								: ""}</td
						>
						<td
							class="whitespace-nowrap"
							title={new Date(deploy.createdAt).toLocaleString()}
							>{timeAgo(deploy.createdAt)}</td
						>
						<td class="text-right!">
							{#if deploy.log}
								<Button
									class="text-accent h-auto p-0 font-semibold"
									aria-expanded={open}
									onclick={() => (openId = open ? null : deploy.id)}
									variant="link">{open ? "Hide log" : "See log"}</Button
								>
							{/if}
						</td>
					</tr>
					{#if open && deploy.log}
						<tr>
							<td class="pt-0!" colspan="4">
								<div class="-mx-5">
									<DeployLogPanel
										errorMessage={deploy.errorMessage}
										log={deploy.log}
									/>
								</div>
							</td>
						</tr>
					{/if}
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</div>
