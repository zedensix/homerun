<script lang="ts">
	import { CircleCheck } from "@lucide/svelte";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	import LogToolbar from "../log-toolbar.svelte";

	const { data } = $props();

	onMount(() => title.set(`${data.serviceLabel} · Homerun's own errors`));
</script>

<div class="flex flex-col gap-5">
	<LogToolbar
		clearable={data.appLogs.length > 0}
		dismissal={data.dismissal}
		serviceId={data.service.id}
	/>

	{#if data.appLogs.length === 0}
		<EmptyState
			icon={CircleCheck}
			subtitle="What Homerun itself couldn't do for this service shows up here."
			title="No errors"
		/>
	{:else}
		<TableFrame label="Homerun's errors about this service, newest first">
			<thead>
				<tr>
					<th class="w-[60%]" scope="col">Message</th>
					<th class="w-[14%]" scope="col">Level</th>
					<th class="w-[13%]" scope="col">From</th>
					<th class="w-[13%]" scope="col">When</th>
				</tr>
			</thead>
			<tbody>
				{#each data.appLogs as log (log.id)}
					<tr>
						<th class="font-mono text-xs wrap-anywhere" scope="row"
							>{log.message}</th
						>
						<td>
							<State
								label={log.level === "error" ? "Error" : "Warning"}
								tone={log.level === "error" ? "bad" : "busy"}
							/>
						</td>
						<td>{log.scope ?? ""}</td>
						<td
							class="whitespace-nowrap"
							title={new Date(log.createdAt).toLocaleString()}
							>{timeAgo(log.createdAt)}</td
						>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</div>
