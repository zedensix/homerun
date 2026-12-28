<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { ListChecks } from "@lucide/svelte";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar, {
		type FilterGroup,
	} from "#lib/components/entity/toolbar.svelte";
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { JOB_TYPE_LABELS } from "#lib/constants.js";
	import { tookLabel } from "#lib/operations/time.js";
	import { getJobQueue, type QueuedJob } from "#lib/remote/jobs.remote.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { jobState } from "#lib/ui/state.js";

	const POLL_MS = 3000;

	const q = $derived(page.url.searchParams.get("q") ?? "");
	const types = $derived(
		(page.url.searchParams.get("type") ?? "").split(",").filter(Boolean),
	);
	const queue = $derived(getJobQueue({ q, types }));
	const jobs = $derived([
		...(queue.current?.active ?? []),
		...(queue.current?.recent ?? []),
	]);
	const filtered = $derived(q !== "" || types.length > 0);

	const filters = $derived<FilterGroup[]>([
		{
			key: "type",
			label: "Type",
			options: (queue.current?.typeCounts ?? []).map(({ count, type }) => ({
				count,
				label: JOB_TYPE_LABELS[type],
				value: type,
			})),
		},
	]);

	onMount(() => {
		const timer = setInterval(() => {
			if (queue.current?.active.length) {
				void queue.refresh();
			}
		}, POLL_MS);
		return () => clearInterval(timer);
	});

	function href(job: QueuedJob): string {
		return resolve("/(protected)/scheduling/jobs/[jobId]", { jobId: job.id });
	}

	function finished(job: QueuedJob): string {
		return job.finishedAt ? timeAgo(job.finishedAt) : "";
	}

	function detail(job: QueuedJob): string {
		return [
			JOB_TYPE_LABELS[job.type],
			job.attempts > 1 ? `attempt ${job.attempts} of ${job.maxAttempts}` : null,
		]
			.filter(Boolean)
			.join(", ");
	}
</script>

{#if queue.ready && jobs.length === 0 && !filtered}
	<EmptyState
		icon={ListChecks}
		subtitle="Deploys, backups and cleanups show up here while they run."
		title="Nothing in the queue"
	/>
{:else}
	<div class="flex flex-col gap-5">
		<EntityToolbar {filters} pageParams={[]} placeholder="Filter jobs" />
		{#if !queue.ready}
			{#each { length: 4 }, i (i)}<Skeleton class="h-9 w-full" />{/each}
		{:else if jobs.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{:else}
			<TableFrame class="max-md:hidden" label="Jobs, newest first">
				<thead>
					<tr>
						<th class="w-[52%]" scope="col">Job</th>
						<th class="w-[18%]" scope="col">Status</th>
						<th class="w-[16%]" scope="col">Took</th>
						<th class="w-[14%]" scope="col">Finished</th>
					</tr>
				</thead>
				<tbody>
					{#each jobs as job (job.id)}
						<tr data-row>
							<th scope="row">
								<TableName
									detail={detail(job)}
									href={href(job)}
									name={job.title}
								/>
							</th>
							<td title={job.error ?? undefined}
								><State {...jobState(job.status)} /></td
							>
							<td class="whitespace-nowrap tabular-nums"
								>{tookLabel(job.startedAt, job.finishedAt) ?? ""}</td
							>
							<td
								class="whitespace-nowrap"
								title={job.finishedAt?.toLocaleString()}>{finished(job)}</td
							>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
			<MobileList
				items={jobs.map((job) => ({
					detail: detail(job),
					href: href(job),
					id: job.id,
					name: job.title,
					note: finished(job),
					state: jobState(job.status),
				}))}
			/>
		{/if}
	</div>
{/if}
