<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import State from "#lib/components/status/state.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import Lifecycle from "#lib/components/workstation/lifecycle.svelte";
	import { workstationStatus } from "#lib/remote/workstations.remote.js";
	import { isWorkstationBusy } from "#lib/workstation/index.js";
	import {
		storedWorkstationState,
		workstationSource,
		workstationState,
	} from "#lib/workstation/rows.js";

	const { data, children } = $props();
	const ws = $derived(data.workstation);

	const status = $derived(workstationStatus(ws.id));
	const phase = $derived(status.current?.status.state ?? null);

	onMount(() => {
		let elapsed = 0;
		const timer = setInterval(() => {
			elapsed += 3;
			if ((phase !== null && isWorkstationBusy(phase)) || elapsed >= 15) {
				elapsed = 0;
				void status.refresh();
			}
		}, 3000);
		return () => clearInterval(timer);
	});

	const tabs = $derived([
		{
			hasWarning: Boolean(ws.lastError),
			href: resolve("/(protected)/workstations/[workstationId]", {
				workstationId: ws.id,
			}),
			id: "overview",
			label: "Overview",
		},
		{
			href: resolve("/(protected)/workstations/[workstationId]/logs", {
				workstationId: ws.id,
			}),
			id: "logs",
			label: "Logs",
		},
		{
			href: resolve("/(protected)/workstations/[workstationId]/observability", {
				workstationId: ws.id,
			}),
			id: "observability",
			label: "Metrics",
		},
		{
			href: resolve("/(protected)/workstations/[workstationId]/settings", {
				workstationId: ws.id,
			}),
			id: "settings",
			label: "Settings",
		},
	]);

	const activeTabId = $derived(
		tabs.findLast((tab) => page.url.pathname.startsWith(tab.href))?.id ?? "",
	);
</script>

<div class="page">
	<PageHeader description={workstationSource(ws)} stacked title={ws.name}>
		{#snippet aside()}
			{#if phase}
				<State {...workstationState(phase)} />
			{:else if status.error}
				<State
					label="Can't reach its host"
					title={status.error.message}
					tone="bad"
				/>
			{:else}
				<State {...storedWorkstationState(ws)} />
			{/if}
		{/snippet}
		{#snippet actions()}<Lifecycle id={ws.id} name={ws.name} />{/snippet}
	</PageHeader>

	<TabNav active={activeTabId} {tabs}>
		{@render children()}
	</TabNav>
</div>
