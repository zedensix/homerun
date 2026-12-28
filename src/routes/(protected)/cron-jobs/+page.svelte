<script lang="ts">
	import { resolve } from "$app/paths";
	import { Clock, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar, {
		type FilterGroup,
	} from "#lib/components/entity/toolbar.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import RunsTable from "#lib/components/scheduling/runs-table.svelte";
	import SchedulesTable from "#lib/components/scheduling/table.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Cron jobs"));

	const filters: FilterGroup[] = [
		{
			key: "kind",
			label: "Type",
			options: [
				{ label: "Container", value: "image" },
				{ label: "Source code", value: "script" },
				{ label: "Host command", value: "exec" },
			],
		},
	];
</script>

<div class="page">
	<PageHeader
		description="Containers, scripts and commands run on a schedule."
		title="Cron jobs"
	>
		{#snippet actions()}
			<Button href={resolve("cron-jobs/new")}
				><Plus class="size-4" />New cron job</Button
			>
		{/snippet}
	</PageHeader>

	{#if data.total === 0 && !data.filtered}
		<EmptyState
			icon={Clock}
			subtitle="Run a database dump, a cleanup script or any image on a schedule."
			title="No cron jobs yet"
		/>
	{:else}
		<div class="flex flex-col gap-5">
			<EntityToolbar
				{filters}
				placeholder="Filter cron jobs"
				quick={{
					key: "enabled",
					label: "Schedule",
					options: [
						{ label: "All", value: "" },
						{ label: "On a timer", value: "on" },
						{ label: "Paused", value: "off" },
					],
				}}
			/>
			{#if data.jobs.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<SchedulesTable entries={data.jobs} label="Cron jobs" />
				<Pagination
					label="cron jobs"
					page={data.page}
					perPage={data.perPage}
					total={data.total}
				/>
			{/if}
		</div>

		{#if data.runs.length > 0}
			<PageSection class="gap-3" title="Recent runs">
				<RunsTable
					label="Recent runs"
					runs={data.runs.map(({ jobName, run }) => ({ ...run, jobName }))}
				/>
			</PageSection>
		{/if}
	{/if}
</div>
