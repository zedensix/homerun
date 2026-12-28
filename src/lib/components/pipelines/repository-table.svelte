<script lang="ts">
	import { resolve } from "$app/paths";

	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { GIT_PROVIDER_KIND_LABELS } from "#lib/git/provider-kinds.js";
	import { formatUsd } from "#lib/pipelines/list.js";
	import type { RepositoryPipelines } from "#lib/services/pipeline.service.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { formatPercent } from "#lib/ui/metrics-format.js";
	import type { StateLook } from "#lib/ui/state.js";

	const { repositories }: { repositories: RepositoryPipelines[] } = $props();

	function href({ repository }: RepositoryPipelines): string {
		return resolve("/(protected)/pipelines/[repositoryId]", {
			repositoryId: repository.id,
		});
	}

	function detail({ repository, services }: RepositoryPipelines): string {
		return services.length
			? services.map((linked) => linked.name).join(", ")
			: GIT_PROVIDER_KIND_LABELS[repository.providerKind];
	}

	function look({ repository }: RepositoryPipelines): StateLook {
		if (repository.pipelinesError) {
			return { label: "Sync failed", tone: "bad" };
		}
		if (!repository.pipelinesEnabled) {
			return { label: "Sync off", tone: "off" };
		}
		return repository.pipelinesSyncedAt
			? {
					label: `Synced ${timeAgo(repository.pipelinesSyncedAt)}`,
					tone: "ok",
				}
			: { label: "Not synced yet", tone: "off" };
	}

	function passed({ stats }: RepositoryPipelines): string {
		const finished = (stats?.succeeded ?? 0) + (stats?.failed ?? 0);
		return finished ? formatPercent(stats?.succeeded ?? 0, finished, 0) : "";
	}
</script>

<TableFrame class="max-md:hidden" label="Watched repositories">
	<thead>
		<tr>
			<th class="w-[36%]" scope="col">Repository</th>
			<th class="w-[28%]" scope="col">Sync</th>
			<th class="w-[12%]" scope="col">Runs</th>
			<th class="w-[12%]" scope="col">Passed</th>
			<th class="w-[12%]" scope="col">Cost</th>
		</tr>
	</thead>
	<tbody>
		{#each repositories as row (row.repository.id)}
			<tr data-row>
				<th scope="row">
					<TableName
						detail={detail(row)}
						href={href(row)}
						name={row.repository.fullName}
					/>
				</th>
				<td title={row.repository.pipelinesError ?? undefined}
					><State {...look(row)} /></td
				>
				<td class="tabular-nums">{row.stats?.runs ?? 0}</td>
				<td class="tabular-nums">{passed(row)}</td>
				<td class="tabular-nums">{formatUsd(row.stats?.costUsd ?? 0)}</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>

<MobileList
	items={repositories.map((row) => ({
		detail: `${row.stats?.runs ?? 0} ${row.stats?.runs === 1 ? "run" : "runs"}`,
		href: href(row),
		id: row.repository.id,
		name: row.repository.fullName,
		state: look(row),
	}))}
/>
