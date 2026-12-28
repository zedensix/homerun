<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { History, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import DeploymentsTable from "#lib/components/deployments/table.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar, {
		type FilterGroup,
	} from "#lib/components/entity/toolbar.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import { SERVICE_STATUS_CONFIG } from "#lib/constants.js";
	import { environmentLabel } from "#lib/deploy/release-channels.js";
	import {
		HISTORY_TRIGGERS,
		historyTriggerLabel,
	} from "#lib/deploy/trigger.js";
	import { title } from "#lib/store/title.js";
	import { Streamed } from "#lib/ui/streamed.svelte.js";

	const { data } = $props();

	const IN_PROGRESS = ["pending", "pulling", "starting"];

	const listing = new Streamed(
		() => `deployments:${data.user.id}:${page.url.search}`,
		() => data.listing,
	);

	onMount(() => title.set("Deployments"));

	$effect(() => {
		if (!listing.current?.counts.inProgress) {
			return;
		}
		const timer = setInterval(() => refreshAll(), 3000);
		return () => clearInterval(timer);
	});

	const filters: FilterGroup[] = $derived([
		{
			key: "status",
			label: "Status",
			options: (
				[
					"running",
					"failed",
					"stopped",
					"pending",
					"pulling",
					"starting",
				] as const
			).map((value) => ({ label: SERVICE_STATUS_CONFIG[value].label, value })),
		},
		{
			key: "trigger",
			label: "Trigger",
			options: HISTORY_TRIGGERS.map((value) => ({
				label: historyTriggerLabel(value),
				value,
			})),
		},
		{
			key: "environment",
			label: "Environment",
			options: data.environments.map((value) => ({
				label: environmentLabel(value),
				value,
			})),
		},
	]);
</script>

<div class="page">
	<PageHeader
		description="Every change that went live, or tried to."
		title="Deployments"
	>
		{#snippet actions()}
			<Button href={resolve("services/new")}
				><Plus class="size-4" />Deploy</Button
			>
		{/snippet}
	</PageHeader>

	{#if listing.current}
		{const { counts, deployments, ...paging } = $derived(listing.current)}
		{#if paging.total === 0 && !data.filtered}
			<EmptyState
				icon={History}
				subtitle="Deploys and rollbacks of every service show up here."
				title="No deployments yet"
			/>
		{:else}
			<div class="flex flex-col gap-5">
				<EntityToolbar
					{filters}
					placeholder="Filter by service or change"
					quick={{
						key: "status",
						label: "Status",
						options: [
							{ count: counts.total, label: "All", value: "" },
							{
								count: counts.inProgress,
								label: "In progress",
								value: IN_PROGRESS.join(","),
							},
							{ count: counts.failed, label: "Failed", value: "failed" },
						],
					}}
				/>
				{#if deployments.length === 0}
					<p class="text-text-muted py-6">
						Nothing matches. Try another word or show all.
					</p>
				{:else}
					<DeploymentsTable {deployments} />
					<Pagination label="deployments" {...paging} />
				{/if}
			</div>
		{/if}
	{:else if listing.failed}
		<p class="text-text-muted py-6">Couldn't load the deployments.</p>
	{:else}
		<div aria-busy="true" class="flex flex-col gap-5">
			<Skeleton class="h-9 w-full max-w-lg" />
			{#each { length: 6 }, i (i)}
				<Skeleton class="h-9 w-full" />
			{/each}
		</div>
	{/if}
</div>
