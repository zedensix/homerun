<script lang="ts" module>
	import type { HistoryTrigger } from "#lib/deploy/trigger.js";
	import type { ContainerStatus, RevisionHealth } from "#lib/types.js";

	export interface HistoryDeployment {
		environment: string;
		errorMessage: string | null;
		finishedAt: Date | null;
		gitCommit: string | null;
		gitMessage: string | null;
		gitRef: string | null;
		health: RevisionHealth | null;
		id: string;
		imageRef: string | null;
		live: boolean;
		/** When it left the queue, null while it still waits. */
		ranAt: Date | null;
		serviceId: string;
		serviceName: string;
		startedAt: Date;
		status: ContainerStatus;
		trigger: HistoryTrigger | null;
		userName: string | null;
	}
</script>

<script lang="ts">
	import { resolve } from "$app/paths";

	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { changeLine } from "#lib/deploy/change.js";
	import { environmentLabel } from "#lib/deploy/release-channels.js";
	import { historyTriggerLabel } from "#lib/deploy/trigger.js";
	import { clock, dayLabel, tookLabel } from "#lib/operations/time.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { deploymentState } from "#lib/ui/state.js";

	const { deployments }: { deployments: HistoryDeployment[] } = $props();

	const days = $derived.by(() => {
		const groups: { label: string; rows: HistoryDeployment[] }[] = [];
		for (const row of deployments) {
			const label = dayLabel(row.startedAt);
			const last = groups.at(-1);
			if (last?.label === label) {
				last.rows.push(row);
			} else {
				groups.push({ label, rows: [row] });
			}
		}
		return groups;
	});

	function href(row: HistoryDeployment): string {
		return resolve(
			"/(protected)/services/[serviceId]/environments/revisions/[revisionId]",
			{ revisionId: row.id, serviceId: row.serviceId },
		);
	}

	/** What the deploy changed, and where it went when that isn't production. */
	function change(row: HistoryDeployment): string {
		const what = changeLine(row);
		return row.environment === "production"
			? what
			: `${what}, ${environmentLabel(row.environment)}`;
	}

	/** Who or what started it and why it failed, for the row's tooltip. */
	function hint(row: HistoryDeployment): string {
		return [
			`${historyTriggerLabel(row.trigger)}${row.userName ? `, ${row.userName}` : ""}`,
			row.imageRef,
			row.errorMessage,
		]
			.filter(Boolean)
			.join("\n");
	}

	function when(row: HistoryDeployment, today: boolean): string {
		return today ? timeAgo(row.startedAt) : clock(row.startedAt);
	}

	function took(row: HistoryDeployment): string {
		return tookLabel(row.ranAt, row.finishedAt) ?? "";
	}
</script>

{#each days as day, i (day.label)}
	<TableFrame class="max-md:hidden" label="Deployments, {day.label}">
		<thead>
			<tr class={i > 0 ? "[&>th]:pt-6" : ""}>
				<th class="w-[44%]" scope="col">
					<h2 class="section-title">{day.label}</h2>
				</th>
				{#each [["Status", "w-[18%]"], ["Took", "w-[18%]"], ["When", "w-[20%]"]] as [label, width] (label)}
					<th class="align-bottom {width}" scope="col">
						<span class={i > 0 ? "sr-only" : ""}>{label}</span>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each day.rows as row (row.id)}
				<tr data-row title={hint(row)}>
					<th scope="row">
						<TableName
							detail={change(row)}
							href={href(row)}
							name={row.serviceName}
						/>
					</th>
					<td>
						<State {...deploymentState(row.status, row.live, row.health)} />
					</td>
					<td class="whitespace-nowrap tabular-nums">{took(row)}</td>
					<td class="whitespace-nowrap">
						<time
							datetime={row.startedAt.toISOString()}
							title={row.startedAt.toLocaleString()}
							>{when(row, day.label === "Today")}</time
						>
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>

	<section class="md:hidden">
		<h2 class="section-title pb-1 {i > 0 ? 'pt-3' : ''}">{day.label}</h2>
		<MobileList
			items={day.rows.map((row) => ({
				detail: change(row),
				href: href(row),
				id: row.id,
				name: row.serviceName,
				note: when(row, day.label === "Today"),
				state: deploymentState(row.status, row.live, row.health),
			}))}
		/>
	</section>
{/each}
