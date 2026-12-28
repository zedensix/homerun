<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Workflow } from "@lucide/svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import type { PipelineRunRow } from "#lib/dto/pipeline-run-dto.js";
	import { formatTook } from "#lib/operations/time.js";
	import {
		formatUsd,
		PIPELINE_SORTS,
		PIPELINE_STATUS_LABELS,
	} from "#lib/pipelines/list.js";
	import { pipelineState } from "#lib/pipelines/state.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { Streamed } from "#lib/ui/streamed.svelte.js";

	interface RunListing {
		counts?: { failed: number; running: number; total: number };
		items: PipelineRunRow[];
		page: number;
		perPage: number;
		total: number;
	}

	interface Props {
		emptySubtitle: string;
		listing: Promise<RunListing>;
		searched: boolean;
		/** Names each run's repository, on the page that lists every one's. */
		showRepository?: boolean;
	}

	const {
		emptySubtitle,
		listing: source,
		searched,
		showRepository = false,
	}: Props = $props();

	const listing = new Streamed(
		() => `pipelines:${page.url.pathname}${page.url.search}`,
		() => source,
	);

	function name(run: PipelineRunRow): string {
		return run.title?.split("\n")[0] || run.name;
	}

	function detail(run: PipelineRunRow): string {
		return [
			showRepository ? run.repositoryName : null,
			run.branch,
			showRepository ? null : run.commitSha?.slice(0, 7),
		]
			.filter(Boolean)
			.join(", ");
	}

	const none = $derived(listing.current?.total === 0 && !searched);

	function href(run: PipelineRunRow): string {
		return resolve("/(protected)/pipelines/[repositoryId]/runs/[runId]", {
			repositoryId: run.repositoryId,
			runId: run.id,
		});
	}

	function took(run: PipelineRunRow): string {
		if (run.durationMs !== null) {
			return formatTook(run.durationMs);
		}
		return run.status === "running"
			? `${formatTook(Date.now() - run.createdAt.getTime())} so far`
			: "";
	}
</script>

{#if none}
	<EmptyState icon={Workflow} subtitle={emptySubtitle} title="No runs yet" />
{:else}
	<div class="flex min-w-0 flex-col gap-5">
		<EntityToolbar
			filters={[
				{
					key: "status",
					label: "Status",
					options: Object.entries(PIPELINE_STATUS_LABELS).map(
						([value, label]) => ({ label, value }),
					),
				},
			]}
			placeholder="Filter by change or branch"
			quick={{
				key: "status",
				label: "Status",
				options: [
					{ count: listing.current?.counts?.total, label: "All", value: "" },
					{
						count: listing.current?.counts?.running,
						label: "Running",
						value: "running,queued",
					},
					{
						count: listing.current?.counts?.failed,
						label: "Failed",
						value: "failure",
					},
				],
			}}
			sorts={PIPELINE_SORTS}
		/>
		{#if listing.failed}
			<p class="text-text-muted py-6">Couldn't load the runs.</p>
		{:else if !listing.current}
			{#each { length: 5 }, i (i)}<Skeleton class="h-9 w-full" />{/each}
		{:else if listing.current.items.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{:else}
			<TableFrame class="max-md:hidden" label="CI runs, newest first">
				<thead>
					<tr>
						<th class="w-[38%]" scope="col">Run</th>
						<th class="w-[18%]" scope="col">Workflow</th>
						<th class="w-[18%]" scope="col">Status</th>
						<th class="w-[14%]" scope="col">Took</th>
						<th class="w-[12%]" scope="col">Started</th>
					</tr>
				</thead>
				<tbody>
					{#each listing.current.items as run (run.id)}
						<tr data-row title="Cost {formatUsd(run.costUsd)}">
							<th scope="row">
								<TableName
									detail={detail(run)}
									href={href(run)}
									name={name(run)}
								/>
							</th>
							<td>{run.name}</td>
							<td><State {...pipelineState(run.status)} /></td>
							<td class="whitespace-nowrap tabular-nums">{took(run)}</td>
							<td
								class="whitespace-nowrap"
								title={run.createdAt.toLocaleString()}
								>{timeAgo(run.createdAt)}</td
							>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
			<MobileList
				items={listing.current.items.map((run) => ({
					detail: detail(run),
					href: href(run),
					id: run.id,
					name: name(run),
					note: timeAgo(run.createdAt),
					state: pipelineState(run.status),
				}))}
			/>
			<Pagination
				label="runs"
				page={listing.current.page}
				perPage={listing.current.perPage}
				total={listing.current.total}
			/>
		{/if}
	</div>
{/if}
