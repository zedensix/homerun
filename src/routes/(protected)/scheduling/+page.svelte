<script lang="ts">
	import { resolve } from "$app/paths";
	import { CalendarClock, Clock, ListChecks, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import SchedulesTable from "#lib/components/scheduling/table.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Schedules"));
</script>

<div class="page">
	<PageHeader description="Everything that runs on a timer." title="Schedules">
		{#snippet actions()}
			<RowMenu label="More actions">
				<DropdownMenu.Item>
					{#snippet child({ props })}
						<a {...props} href={resolve("scheduling/jobs")}>
							<ListChecks class="size-4" />
							Job queue
						</a>
					{/snippet}
				</DropdownMenu.Item>
				<DropdownMenu.Item>
					{#snippet child({ props })}
						<a {...props} href={resolve("cron-jobs")}>
							<Clock class="size-4" />
							Cron jobs and their runs
						</a>
					{/snippet}
				</DropdownMenu.Item>
			</RowMenu>
			<Button href={resolve("cron-jobs/new")}
				><Plus class="size-4" />New schedule</Button
			>
		{/snippet}
	</PageHeader>

	{#if data.total === 0}
		<EmptyState
			icon={CalendarClock}
			subtitle="Cron jobs, volume backups and scheduled redeploys all show up here."
			title="Nothing on a timer yet"
		/>
	{:else}
		<div class="flex flex-col gap-5">
			<EntityToolbar
				placeholder="Filter schedules"
				quick={{
					key: "status",
					label: "Status",
					options: [
						{ count: data.counts.total, label: "All", value: "" },
						{ count: data.counts.failed, label: "Failed", value: "failed" },
						{ count: data.counts.paused, label: "Paused", value: "paused" },
					],
				}}
			/>
			{#if data.entries.length === 0}
				<p class="text-text-muted py-6">
					Nothing matches. Try another word or show all.
				</p>
			{:else}
				<SchedulesTable entries={data.entries} label="Schedules" />
			{/if}
		</div>
	{/if}
</div>
