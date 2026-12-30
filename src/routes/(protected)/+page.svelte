<script lang="ts">
	import { resolve } from "$app/paths";
	import { Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount, untrack } from "svelte";

	import { ActivityFeedClient } from "#lib/activity/feed.svelte.js";
	import { can } from "#lib/auth/permissions.js";
	import ErrorBoundary from "#lib/components/error/boundary.svelte";
	import Host from "#lib/components/overview/host.svelte";
	import Needs from "#lib/components/overview/needs.svelte";
	import QuickDeployTemplates from "#lib/components/overview/quick-deploy-templates.svelte";
	import RecentDeployments from "#lib/components/overview/recent-deployments.svelte";
	import Traffic from "#lib/components/overview/traffic.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import { needsList, needsTitle } from "#lib/overview/needs.js";
	import { getSetupStatus } from "#lib/remote/setup.remote.js";
	import { title } from "#lib/store/title.js";
	import { Streamed } from "#lib/ui/streamed.svelte.js";

	const { data } = $props();

	const statsData = new Streamed(
		() => `dashboard:stats:${data.user.id}`,
		() => data.stats,
	);
	const uptimeData = new Streamed(
		() => `dashboard:uptime:${data.user.id}`,
		() => data.uptimeDown,
	);
	const monitoringData = new Streamed(
		() => `dashboard:monitoring:${data.user.id}`,
		() => data.monitoring,
	);
	const overCapacityData = new Streamed(
		() => "dashboard:over-capacity",
		() => data.overCapacity,
	);
	const templatesData = new Streamed(
		() => `dashboard:templates:${data.user.id}`,
		() => data.frontPageTemplates,
	);
	const updatesData = new Streamed(
		() => `dashboard:updates:${data.user.id}`,
		() => data.availableUpdates,
	);
	const failingData = new Streamed(
		() => `dashboard:failing:${data.user.id}`,
		() => data.failing,
	);
	const unprotectedData = new Streamed(
		() => `dashboard:unprotected:${data.user.id}`,
		() => data.unprotected,
	);
	const marksData = new Streamed(
		() => `dashboard:marks:${data.user.id}`,
		() => data.serviceMarks,
	);
	const setup = getSetupStatus();
	const feed = untrack(() => data.readsServices)
		? new ActivityFeedClient()
		: null;

	const needs = $derived(
		needsList({
			alerts: feed?.snapshot?.alerts,
			canWriteServices: can(data.permissions, "services", "write"),
			canWriteSettings: can(data.permissions, "settings", "write"),
			failing: failingData.current,
			overCapacity: overCapacityData.current,
			readsSettings: data.readsSettings,
			setup: setup.current,
			unprotected: unprotectedData.current,
			updates: updatesData.current,
			uptimeDown: uptimeData.current,
		}),
	);
	const checking = $derived(
		statsData.pending || failingData.pending || unprotectedData.pending,
	);
	const running = $derived.by(() => {
		const stats = statsData.current;
		if (!stats) {
			return "Checking your services";
		}
		if (stats.totalServices === 0) {
			return "Nothing is deployed yet.";
		}
		return stats.running === stats.totalServices
			? `All ${stats.totalServices} services are running normally.`
			: `${stats.running} of ${stats.totalServices} services are running normally.`;
	});

	onMount(() => {
		title.set("Overview");
	});
</script>

<div class="page gap-10">
	<div class="flex flex-col gap-8">
		<PageHeader
			description={running}
			title={checking ? "Overview" : needsTitle(needs.length)}
		>
			{#snippet actions()}
				{#if can(data.permissions, "services", "write")}
					<Button class="max-md:hidden" href={resolve("services/new")}>
						<Plus />
						Deploy
					</Button>
				{/if}
			{/snippet}
		</PageHeader>
		{#if needs.length}
			<Needs {needs} />
		{/if}
	</div>

	{#if templatesData.current?.length}
		<QuickDeployTemplates templates={templatesData.current} />
	{/if}

	<Traffic failed={monitoringData.failed} monitoring={monitoringData.current} />

	<div
		class="grid grid-cols-1 gap-x-16 gap-y-10 xl:grid-cols-[minmax(0,1fr)_17.5rem]"
	>
		{#if feed}
			<RecentDeployments
				now={feed.now}
				serviceMarks={marksData.current ?? {}}
				snapshot={feed.snapshot}
			/>
		{/if}
		<ErrorBoundary title="The host's usage didn't load.">
			<Host />
		</ErrorBoundary>
	</div>
</div>
