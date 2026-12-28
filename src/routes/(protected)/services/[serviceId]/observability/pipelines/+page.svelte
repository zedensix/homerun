<script lang="ts">
	import { resolve } from "$app/paths";
	import { Workflow } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import RunTable from "#lib/components/pipelines/run-table.svelte";
	import { pipelineFacts } from "#lib/pipelines/facts.js";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	const { data } = $props();
	const linked = $derived(data.linked);

	onMount(() => title.set(`${data.serviceLabel} · Pipelines`));
</script>

{#if !linked}
	<EmptyState
		icon={Workflow}
		subtitle="Link one from Pipelines to see its CI runs here, and errors lead to its code."
		title="No repository linked"
	>
		<Button href={resolve("pipelines")} variant="outline">Open Pipelines</Button
		>
	</EmptyState>
{:else}
	{const repository = $derived(linked.repository)}
	{#if repository.pipelinesError}
		<Alert title="The last sync failed.">{repository.pipelinesError}</Alert>
	{/if}
	<DetailColumns
		facts={[
			{
				href: resolve("/(protected)/pipelines/[repositoryId]", {
					repositoryId: repository.id,
				}),
				label: "Repository",
				value: repository.fullName,
			},
			{
				label: "Read",
				value: repository.pipelinesSyncedAt
					? timeAgo(repository.pipelinesSyncedAt)
					: null,
			},
			...pipelineFacts(linked.overview.window, linked.overview.allTime),
		]}
		title="Last {linked.windowDays} days"
	>
		<RunTable
			emptySubtitle="They show up after the repository's first sync."
			listing={linked.listing}
			searched={linked.searched}
		/>
	</DetailColumns>
{/if}
