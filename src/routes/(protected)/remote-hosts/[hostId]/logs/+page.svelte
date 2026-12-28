<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { FileText, RefreshCw } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import DeployLogPanel from "#lib/components/deploy/log-panel.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set(`${data.host.name}, Logs`));

	let refreshing = $state(false);
	const log = $derived(
		data.lines
			.map((entry) => `${new Date(entry.time).toLocaleString()}  ${entry.line}`)
			.join("\n"),
	);

	async function refresh() {
		refreshing = true;
		await refreshAll().finally(() => {
			refreshing = false;
		});
	}
</script>

<PageSection
	action={refreshButton}
	description="Since the agent last started, its last 2,000 lines."
	title="Agent log"
>
	{#if data.error}
		<Alert title="Couldn't read the log.">{data.error}</Alert>
	{:else if data.lines.length === 0}
		<EmptyState icon={FileText} title="Nothing logged yet" />
	{:else}
		<div class="-mx-5 flex h-[36rem] flex-col">
			<DeployLogPanel errorMessage={null} fill {log} logName="agent log" />
		</div>
	{/if}
</PageSection>

{#snippet refreshButton()}
	<Button disabled={refreshing} onclick={refresh} variant="outline">
		<RefreshCw class="size-4 {refreshing ? 'animate-spin' : ''}" />Refresh
	</Button>
{/snippet}
