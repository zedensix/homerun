<script lang="ts">
	import { onMount } from "svelte";

	import ErrorBoundary from "#lib/components/error/boundary.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import JobQueue from "#lib/components/scheduling/job-queue.svelte";
	import { title } from "#lib/store/title.js";

	onMount(() => title.set("Job queue"));
</script>

<div class="page">
	<PageHeader
		description="Deploys, builds, backups and cleanups, one at a time per service."
		title="Job queue"
	/>
	<ErrorBoundary title="The job queue didn't load.">
		<JobQueue />
	</ErrorBoundary>
</div>
