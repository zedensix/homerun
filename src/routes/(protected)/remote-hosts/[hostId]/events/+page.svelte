<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { History, RefreshCw } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	const { data } = $props();

	onMount(() => title.set(`${data.host.name}, Events`));

	let refreshing = $state(false);

	async function refresh() {
		refreshing = true;
		await refreshAll().finally(() => {
			refreshing = false;
		});
	}

	function failed(action: string, exitCode: string | undefined): boolean {
		return (
			action === "oom" ||
			action === "kill" ||
			(action === "die" && !!exitCode && exitCode !== "0")
		);
	}
</script>

<PageSection
	action={refreshButton}
	class="gap-2"
	description="From the last day, newest first."
	title="Docker events"
>
	{#if data.error}
		<Alert title="Couldn't read the events.">{data.error}</Alert>
	{:else if data.events.length === 0}
		<EmptyState icon={History} title="No events in the last day" />
	{:else}
		<TableFrame label="Docker events">
			<thead>
				<tr>
					<th class="w-[34%]" scope="col">Object</th>
					<th class="w-[12%]" scope="col">Type</th>
					<th class="w-[18%]" scope="col">Action</th>
					<th class="w-[22%]" scope="col">Image</th>
					<th class="w-[14%]" scope="col">When</th>
				</tr>
			</thead>
			<tbody>
				{#each data.events as event, index (index)}
					<tr data-row>
						<th scope="row">
							<span class="text-text font-semibold wrap-anywhere"
								>{event.name ?? event.id.slice(0, 12)}</span
							>
						</th>
						<td>{event.type}</td>
						<td class={failed(event.action, event.exitCode) ? "text-bad!" : ""}>
							{event.action}{event.exitCode ? ` (exit ${event.exitCode})` : ""}
						</td>
						<td class="wrap-anywhere">{event.image ?? ""}</td>
						<td
							class="whitespace-nowrap"
							title={new Date(event.time).toLocaleString()}
						>
							{timeAgo(new Date(event.time))}
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</PageSection>

{#snippet refreshButton()}
	<Button disabled={refreshing} onclick={refresh} variant="outline">
		<RefreshCw class="size-4 {refreshing ? 'animate-spin' : ''}" />Refresh
	</Button>
{/snippet}
