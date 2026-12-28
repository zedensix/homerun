<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { ArrowUpRight } from "@lucide/svelte";
	import * as Select from "@zedensix/ui/select";
	import { onDestroy, onMount, untrack } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import SideNav from "#lib/components/page/side-nav.svelte";
	import SectionNav from "#lib/components/section-nav.svelte";
	import State from "#lib/components/status/state.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import {
		DeployProgress,
		provideDeployProgress,
	} from "#lib/deploy/progress.svelte.js";
	import { environmentLabel } from "#lib/deploy/release-channels.js";
	import {
		latestDeployment,
		syncServiceStatuses,
	} from "#lib/remote/service-status.remote.js";
	import { primaryHostname } from "#lib/service/domains.js";
	import { serviceNav, settingsIcon } from "#lib/service/pages.js";
	import { serviceState } from "#lib/ui/state.js";

	import ServiceActions from "./service-actions.svelte";

	const { data, children } = $props();

	const svc = $derived(data.service);

	const progress = provideDeployProgress(
		new DeployProgress({
			id: () => svc.id,
			name: () => svc.name,
		}),
	);

	const DEPLOY_POLL_MS = 4000;

	const polledDeployment = $derived(latestDeployment(svc.id));

	$effect(() => {
		const latest = data.lastDeployment ?? undefined;
		const status = svc.currentStatus;
		untrack(() => progress.follow(latest, status));
	});

	$effect(() => {
		const latest = polledDeployment.current ?? undefined;
		const status = svc.currentStatus;
		untrack(() => progress.follow(latest, status));
	});

	onMount(() => {
		const timer = setInterval(() => {
			if (!document.hidden && progress.pendingAction === null) {
				void polledDeployment.refresh();
			}
		}, DEPLOY_POLL_MS);
		return () => clearInterval(timer);
	});

	onDestroy(() => progress.close());

	const base = $derived(
		resolve("/(protected)/services/[serviceId]", { serviceId: svc.id }),
	);

	const synced = $derived(
		syncServiceStatuses(svc.containerId || svc.swarmServiceId ? [svc.id] : []),
	);
	const liveStatus = $derived(
		synced.current?.find((row) => row.id === svc.id)?.status ??
			svc.currentStatus,
	);
	const look = $derived(
		progress.pendingAction === "deploy"
			? { label: "Deploying", tone: "busy" as const }
			: serviceState(liveStatus, data.health),
	);

	const domain = $derived(
		svc.dnsResolvable
			? primaryHostname(svc, data.stackSlug, data.serviceDomain)
			: null,
	);

	const nav = $derived(
		serviceNav(base, page.url.pathname, data.uiMode, {
			git: svc.buildSource === "git",
			preview: Boolean(svc.previewParentId),
		}),
	);
	const tabs = $derived(
		nav.tabs.map((tab) => ({
			...tab,
			hasWarning:
				(tab.id === "deployments" &&
					data.lastDeployment?.status === "failed") ||
				(tab.id === "metrics" && data.openErrors > 0),
		})),
	);
	const warnings = $derived({
		"service/security":
			data.latestScan?.status === "failed" ||
			(data.latestScan?.counts.critical ?? 0) > 0,
	});
	const sectioned = $derived(
		nav.pages.length > 1 && !page.url.pathname.endsWith("/observability/logs"),
	);
</script>

{#snippet link(className: string)}
	{#if domain}
		<a
			class="text-accent inline-flex min-w-0 items-center gap-1 font-semibold hover:underline {className}"
			href="{data.publicScheme}://{domain}"
			rel="noopener noreferrer"
			target="_blank"
		>
			<span class="truncate">{domain}</span>
			<ArrowUpRight class="size-3.5 shrink-0 max-md:hidden" />
		</a>
	{/if}
{/snippet}

{#snippet publicLink()}
	{@render link("max-md:hidden")}
{/snippet}

<div class="page">
	<PageHeader
		description={domain ? publicLink : undefined}
		stacked
		title={svc.name}
	>
		{#snippet aside()}
			<State label={look.label} tone={look.tone} />
			{#if data.environments.length > 1}
				<Select.Root
					onValueChange={(id) =>
						void goto(
							page.url.pathname.replace(
								`/services/${svc.id}`,
								`/services/${id}`,
							),
						)}
					type="single"
					value={svc.id}
				>
					<Select.Trigger
						class="bg-surface-2 h-7.5! capitalize gap-1.5 border-transparent! px-2.5 py-0 font-semibold"
						aria-label="Environment"
					>
						{environmentLabel(
							data.environments.find((env) => env.id === svc.id)?.name ??
								"production",
						)}
					</Select.Trigger>
					<Select.Content>
						{#each data.environments as env (env.id)}
							<Select.Item
								class="capitalize"
								label={environmentLabel(env.name)}
								value={env.id}
							/>
						{/each}
					</Select.Content>
				</Select.Root>
			{/if}
			{@render link("ml-auto md:hidden")}
		{/snippet}
		{#snippet actions()}
			<ServiceActions
				actionPath={base}
				canRollBack={data.canRollBack}
				{progress}
				service={svc}
			/>
		{/snippet}
	</PageHeader>

	<TabNav
		active={nav.tab}
		class={nav.tab === "overview" ? "max-md:hidden" : ""}
		{tabs}
	>
		{#if nav.tab === "settings"}
			<SideNav
				active={nav.activeHref}
				items={nav.pages.map(({ href, id, label }) => ({
					href,
					icon: settingsIcon(id),
					label,
					warning: id in warnings && warnings[id as keyof typeof warnings],
				}))}
				label="Service settings"
			>
				{@render children()}
			</SideNav>
		{:else if sectioned}
			<SectionNav label="{nav.tab} sections" sections={nav.pages}>
				{@render children()}
			</SectionNav>
		{:else}
			{@render children()}
		{/if}
	</TabNav>
</div>
