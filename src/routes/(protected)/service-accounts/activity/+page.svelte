<script lang="ts">
	import { onMount } from "svelte";

	import AuditLogTable from "#lib/components/audit-log-table.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Service account activity"));
</script>

<div class="page">
	<PageHeader
		description="The latest uses of every service account's keys, deleted accounts included."
		title="Activity"
	/>
	<AuditLogTable entries={data.entries} showActor />
</div>
