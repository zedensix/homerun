<script lang="ts">
	import { resolve } from "$app/paths";

	import {
		type ActivitySnapshot,
		elapsedSeconds,
		formatElapsed,
	} from "#lib/activity/index.js";
	import Mark from "#lib/components/mark.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import State from "#lib/components/status/state.svelte";
	import { changeLine } from "#lib/deploy/change.js";
	import { serviceBrand } from "#lib/service/engine.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { deploymentState } from "#lib/ui/state.js";

	interface Props {
		/** The clock a running deploy's duration ticks against. */
		now: number;
		/** Each service's icon and image by id, for the row's tile. */
		serviceMarks: Record<string, { icon: string | null; image: string }>;
		/** The live activity feed, null until its first snapshot. */
		snapshot: ActivitySnapshot | null;
	}

	const { now, serviceMarks, snapshot }: Props = $props();

	const ROWS = 5;

	const rows = $derived.by(() => {
		const seen = new Set<string>();
		return [...(snapshot?.deploying ?? []), ...(snapshot?.recent ?? [])]
			.map((dep) => {
				const live = dep.status === "running" && !seen.has(dep.serviceId);
				if (dep.status === "running") {
					seen.add(dep.serviceId);
				}
				return { ...dep, look: deploymentState(dep.status, live) };
			})
			.slice(0, ROWS);
	});
</script>

<PageSection plain class="gap-1" title="Recent deployments">
	{#snippet action()}
		<a
			class="text-accent font-semibold hover:underline"
			href={resolve("deployments")}>All deployments</a
		>
	{/snippet}
	{#if !snapshot}
		<div class="flex flex-col gap-3 py-3">
			<Skeleton class="h-10 w-full" />
			<Skeleton class="h-10 w-full" />
		</div>
	{:else if rows.length === 0}
		<p class="text-text-muted py-3">Nothing deployed yet.</p>
	{:else}
		<ul>
			{#each rows as dep (dep.id)}
				{const mark = $derived(serviceMarks[dep.serviceId])}
				<li class="border-border border-b">
					<a
						class="hover:bg-surface-2 -mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-md px-3 py-3 transition-colors md:grid-cols-[minmax(0,1fr)_20%_12%_15%]"
						href="{resolve('services')}/{dep.serviceId}"
						title={dep.errorMessage ?? undefined}
					>
						<span class="flex min-w-0 items-center gap-3">
							<Mark
								brand={mark && serviceBrand(mark)}
								icon={mark?.icon}
								name={dep.serviceName}
							/>
							<span class="flex min-w-0 flex-col">
								<span class="truncate font-semibold">{dep.serviceName}</span>
								<span class="text-text-subtle truncate text-xs"
									>{changeLine(dep)}</span
								>
							</span>
						</span>
						<State label={dep.look.label} tone={dep.look.tone} />
						<span
							class="text-text-muted tabular-nums max-md:hidden"
							title="How long the deploy took"
						>
							{dep.startedAt
								? formatElapsed(
										elapsedSeconds(dep.startedAt, dep.finishedAt, now),
									)
								: ""}
						</span>
						<span class="text-text-muted text-right max-md:hidden"
							>{timeAgo(dep.createdAt)}</span
						>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</PageSection>
