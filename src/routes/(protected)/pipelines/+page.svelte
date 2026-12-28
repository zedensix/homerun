<script lang="ts">
	import { onMount } from "svelte";

	import RunTable from "#lib/components/pipelines/run-table.svelte";
	import PipelinesShell from "#lib/components/pipelines/shell.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Pipelines"));
</script>

<PipelinesShell active="runs" repositories={data.overview.repositories}>
	<RunTable
		emptySubtitle="They show up after the first sync."
		listing={data.listing}
		searched={data.searched}
		showRepository
	/>
</PipelinesShell>
