<script lang="ts">
	import { resolve } from "$app/paths";
	import { ChevronRight } from "@lucide/svelte";
	import { onMount } from "svelte";

	import ConnectionStrings from "#lib/components/connection-strings.svelte";
	import LastDay from "#lib/components/monitoring/last-day.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import { changeDetail, changeLine } from "#lib/deploy/change.js";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { formatMs, formatPercent } from "#lib/ui/metrics-format.js";
	import { revisionState } from "#lib/ui/state.js";

	import DeployInProgress from "./deploy-in-progress.svelte";
	import Details from "./overview-details.svelte";

	const { data } = $props();

	const svc = $derived(data.service);

	onMount(() => title.set(data.serviceLabel));

	const base = $derived(
		resolve("/(protected)/services/[serviceId]", { serviceId: svc.id }),
	);
	const revisions = $derived(data.revisions);
	const live = $derived(revisions.find((revision) => revision.current));
	const traffic = $derived(data.monitoring.traffic);

	const rows = $derived([
		{
			href: `${base}/environments/revisions`,
			label: "Deployments",
			note: revisions[0]
				? `${revisionState(revisions[0]).label}, ${timeAgo(revisions[0].createdAt)}`
				: "None yet",
		},
		{
			href: `${base}/observability`,
			label: "Metrics",
			note:
				traffic.requests > 0
					? `${formatMs(traffic.avgResponseMs)}, ${formatPercent(traffic.status4xx + traffic.status5xx, traffic.requests)} errors`
					: "",
		},
		{
			href: `${base}/settings`,
			label: "Settings",
			note: `${svc.replicas} ${svc.replicas === 1 ? "replica" : "replicas"}`,
		},
	]);
</script>

<DeployInProgress buildSource={svc.buildSource} />

<LastDay monitoring={data.monitoring} />

<ul class="md:hidden">
	{#each rows as row (row.href)}
		<li class="border-border border-b">
			<a class="flex h-14 items-center gap-3" href={row.href}>
				<span class="flex-1 font-semibold">{row.label}</span>
				<span class="text-text-muted">{row.note}</span>
				<ChevronRight class="text-text-subtle size-4" />
			</a>
		</li>
	{/each}
</ul>

<div class="flex flex-wrap gap-x-16 gap-y-10">
	<PageSection
		plain
		class="flex-[999_1_420px] gap-1 max-md:hidden"
		title="Recent deployments"
	>
		{#snippet action()}
			<a
				class="text-accent font-semibold hover:underline"
				href="{base}/environments/revisions">All deployments</a
			>
		{/snippet}
		{#if revisions.length === 0}
			<p class="text-text-muted py-3">Nothing deployed yet.</p>
		{:else}
			<ul>
				{#each revisions as revision (revision.id)}
					{const look = $derived(revisionState(revision))}
					<li class="border-border border-b">
						<a
							class="hover:bg-surface-2 -mx-3 grid grid-cols-[minmax(0,1fr)_23%_15%] items-center gap-4 rounded-md px-3 py-3"
							href="{base}/environments/revisions/{revision.id}"
						>
							<span class="flex min-w-0 flex-col">
								<span class="truncate font-semibold"
									>{changeLine(revision)}</span
								>
								<span class="text-text-subtle truncate text-xs"
									>{changeDetail(revision)}</span
								>
							</span>
							<State label={look.label} tone={look.tone} />
							<span class="text-text-muted text-right"
								>{timeAgo(revision.createdAt)}</span
							>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</PageSection>
	<div class="min-w-0 flex-[1_1_280px]">
		<Details
			dependsOn={data.dependsOn}
			health={data.health}
			image={live?.imageRef ?? (svc.image ? `${svc.image}:${svc.tag}` : null)}
			service={svc}
			usage={data.usage}
			usedBy={data.usedBy}
		/>
	</div>
</div>

<ConnectionStrings
	service={{
		command: svc.command,
		containerPort: svc.containerPort,
		envVars: svc.envVars ?? {},
		image: svc.image,
		name: svc.name,
		slug: svc.slug,
	}}
/>
