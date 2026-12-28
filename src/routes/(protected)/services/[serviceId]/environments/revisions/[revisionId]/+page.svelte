<script lang="ts">
	import { resolve } from "$app/paths";
	import { ChevronLeft } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import DeployLogPanel from "#lib/components/deploy/log-panel.svelte";
	import RollBackDialog from "#lib/components/deploy/roll-back-dialog.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { changeDetail, changeLine, shortImage } from "#lib/deploy/change.js";
	import { historyTriggerLabel } from "#lib/deploy/trigger.js";
	import { tookLabel } from "#lib/operations/time.js";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { deploymentState, revisionState } from "#lib/ui/state.js";

	const { data } = $props();
	const service = $derived(data.service);
	const revision = $derived(data.revision);

	onMount(() => title.set(`${data.serviceLabel} · Deployment`));

	let picked = $state.raw<typeof revision | null>(null);

	const imageRef = $derived(
		revision.imageRef ?? `${service.image}:${service.tag}`,
	);
	const commitHref = $derived.by(() => {
		const url = service.gitUrl;
		if (!(revision.gitCommit && url?.startsWith("http"))) {
			return null;
		}
		return `${url.replace(/\.git$/, "").replace(/\/$/, "")}/commit/${revision.gitCommit}`;
	});
	const kept = $derived(
		!revision.deployable ? "Never ran" : revision.retained ? "Yes" : "No",
	);
</script>

<div class="flex flex-col gap-2">
	<a
		class="text-text-muted hover:text-text -ml-1 inline-flex items-center gap-1 self-start font-semibold"
		href={resolve("/(protected)/services/[serviceId]/environments/revisions", {
			serviceId: service.id,
		})}
	>
		<ChevronLeft class="size-4" />
		All deployments
	</a>
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div class="flex min-w-0 flex-col gap-1">
			<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
				<h2 class="text-xl font-extrabold tracking-[-0.01em] wrap-anywhere">
					{changeLine(revision)}
				</h2>
				<State {...revisionState(revision)} />
			</div>
			<p class="text-text-muted">{changeDetail(revision)}</p>
		</div>
		{#if revision.deployable && !revision.current}
			<Button onclick={() => (picked = revision)} variant="outline">
				Roll back to this
			</Button>
		{/if}
	</div>
</div>

{#if revision.errorMessage || revision.healthReason}
	<p class="text-bad font-semibold wrap-anywhere">
		{revision.errorMessage ?? revision.healthReason}
	</p>
{/if}

<div class="flex flex-wrap gap-x-16 gap-y-10">
	<PageSection plain class="min-w-0 flex-[999_1_420px]" title="Log">
		{#if revision.log}
			<DeployLogPanel errorMessage={revision.errorMessage} log={revision.log} />
		{:else}
			<p class="text-text-muted">No log was recorded.</p>
		{/if}
	</PageSection>
	<section class="min-w-0 flex-[1_1_280px]">
		<h2 class="section-title">Details</h2>
		<dl class="fact-list mt-1">
			<div>
				<dt>Image</dt>
				<dd class="font-mono text-xs" title={imageRef}>
					{shortImage(imageRef)}
				</dd>
			</div>
			{#if revision.gitCommit}
				<div>
					<dt>Commit</dt>
					<dd class="font-mono text-xs">
						{#if commitHref}
							<a
								class="text-accent hover:underline"
								href={commitHref}
								rel="noreferrer"
								target="_blank">{revision.gitCommit.slice(0, 7)}</a
							>
						{:else}
							{revision.gitCommit.slice(0, 7)}
						{/if}
					</dd>
				</div>
			{/if}
			{#if revision.imageDigest}
				<div>
					<dt>Digest</dt>
					<dd class="font-mono text-xs" title={revision.imageDigest}>
						{revision.imageDigest.replace("sha256:", "").slice(0, 12)}
					</dd>
				</div>
			{/if}
			<div>
				<dt>First deployed</dt>
				<dd>{timeAgo(revision.createdAt)}</dd>
			</div>
			<div>
				<dt>Took</dt>
				<dd>{tookLabel(revision.startedAt, revision.finishedAt) ?? "—"}</dd>
			</div>
			<div>
				<dt>Image kept on this server</dt>
				<dd>{kept}</dd>
			</div>
		</dl>
	</section>
</div>

{#if data.deployments.length > 1}
	<TableFrame label="Every time it was deployed">
		<thead>
			<tr>
				<th class="w-[42%]" scope="col"
					><h2 class="section-title">Every time it was deployed</h2></th
				>
				<th class="w-[16%] align-bottom" scope="col">Status</th>
				<th class="w-[16%] align-bottom" scope="col">Took</th>
				<th class="align-bottom" scope="col">When</th>
			</tr>
		</thead>
		<tbody>
			{#each data.deployments as deployment, i (deployment.id)}
				<tr title={deployment.errorMessage}>
					<th scope="row"
						>{deployment.rollback
							? "Rollback"
							: historyTriggerLabel(deployment.trigger)}</th
					>
					<td
						><State
							{...deploymentState(
								deployment.status,
								revision.current && i === 0,
								null,
							)}
						/></td
					>
					<td class="tabular-nums"
						>{tookLabel(deployment.startedAt, deployment.finishedAt) ?? ""}</td
					>
					<td>{timeAgo(deployment.createdAt)}</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}

<RollBackDialog serviceId={service.id} bind:revision={picked} />
