<script lang="ts">
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";

	import LogExplorer from "#lib/components/log/explorer.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();
	const ws = $derived(data.workstation);

	onMount(() => title.set(`${ws.name} · Logs`));
</script>

{#if ws.remoteHostId}
	<p class="text-text-muted">
		This workstation runs on a remote host, so only what its running container
		prints is shown. Earlier lines aren't kept.
	</p>
{/if}
<LogExplorer
	downloadHref={resolve(
		"/(protected)/workstations/[workstationId]/logs/history/download",
		{ workstationId: ws.id },
	)}
	history={data.history}
	instanceLabel="Container"
	streamUrl={resolve("/(protected)/workstations/[workstationId]/logs/stream", {
		workstationId: ws.id,
	})}
/>
