<script lang="ts">
	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import RunTable from "#lib/components/pipelines/run-table.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { formatTook } from "#lib/operations/time.js";
	import { pipelineFacts } from "#lib/pipelines/facts.js";
	import { formatUsd } from "#lib/pipelines/list.js";
	import { formatPercent } from "#lib/ui/metrics-format.js";

	const { data } = $props();

	const took = (ms: number | null) => (ms === null ? "" : formatTook(ms));
</script>

<DetailColumns
	facts={pipelineFacts(data.overview.window, data.overview.allTime)}
	title="Last {data.windowDays} days"
>
	<RunTable
		emptySubtitle={data.repository.pipelinesEnabled
			? "They show up after the first sync."
			: "Turn syncing on under Settings to read them."}
		listing={data.listing}
		searched={data.searched}
	/>

	{#if data.overview.workflows.length > 0}
		<TableFrame label="Workflows, last {data.windowDays} days">
			<thead>
				<tr>
					<th class="w-[34%]" scope="col">
						<h2 class="section-title">Workflows</h2>
					</th>
					<th class="align-bottom" scope="col">Runs</th>
					<th class="align-bottom" scope="col">Passed</th>
					<th class="align-bottom" scope="col">Usually</th>
					<th class="align-bottom" scope="col">Slowest 5%</th>
					<th class="align-bottom" scope="col">Minutes</th>
					<th class="align-bottom" scope="col">Cost</th>
				</tr>
			</thead>
			<tbody>
				{#each data.overview.workflows as workflow (workflow.name)}
					<tr class="tabular-nums">
						<th scope="row"><TableName name={workflow.name ?? "Unnamed"} /></th>
						<td>{workflow.runs}</td>
						<td
							>{workflow.succeeded + workflow.failed
								? formatPercent(
										workflow.succeeded,
										workflow.succeeded + workflow.failed,
										0,
									)
								: ""}</td
						>
						<td>{took(workflow.p50Ms)}</td>
						<td>{took(workflow.p95Ms)}</td>
						<td>{workflow.billableMinutes}</td>
						<td>{formatUsd(workflow.costUsd)}</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</DetailColumns>
