<script lang="ts">
	import { onMount } from "svelte";

	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import RepositoryTable from "#lib/components/pipelines/repository-table.svelte";
	import PipelinesShell from "#lib/components/pipelines/shell.svelte";
	import { pipelineFacts } from "#lib/pipelines/facts.js";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Pipelines · Repositories"));
</script>

<PipelinesShell active="repositories" repositories={data.overview.repositories}>
	<DetailColumns
		facts={pipelineFacts(data.overview.window, data.overview.allTime)}
		title="Last {data.windowDays} days"
	>
		<RepositoryTable repositories={data.overview.repositories} />
	</DetailColumns>
</PipelinesShell>
