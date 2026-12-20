<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import {
		Play,
		Settings,
		SlidersHorizontal,
		SquareTerminal,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import TabNav from "#lib/components/tab-nav.svelte";
	import { describeCronJobTarget } from "#lib/cron/job-script.js";
	import { getCronJobRuns } from "#lib/remote/cron-runs.remote.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, children } = $props();
	const job = $derived(data.job);

	$effect(() => {
		title.set(job.name);
	});

	const runsHref = $derived(
		resolve("/(protected)/cron-jobs/[cronJobId]", { cronJobId: job.id }),
	);

	const tabs = $derived([
		{
			description: "Every run with its output, and running it now",
			href: runsHref,
			icon: SquareTerminal,
			id: "runs",
			label: "Runs",
			summary: job.lastRunAt
				? `Last run ${timeAgo(job.lastRunAt)}`
				: "Never run yet",
		},
		{
			href: resolve("/(protected)/cron-jobs/[cronJobId]/configuration", {
				cronJobId: job.id,
			}),
			description: "Schedule, what it runs, its environment and mounts",
			icon: SlidersHorizontal,
			id: "configuration",
			label: "Configuration",
			summary: job.enabled
				? `${job.schedule} · ${describeCronJobTarget(job)}`
				: "Paused",
		},
		{
			href: resolve("/(protected)/cron-jobs/[cronJobId]/settings", {
				cronJobId: job.id,
			}),
			description: "Danger zone",
			icon: Settings,
			id: "settings",
			label: "Settings",
		},
	]);

	const activeTabId = $derived(
		tabs.findLast((tab) => page.url.pathname.startsWith(tab.href))?.id ?? "",
	);
</script>

<div class="p-5 md:p-6">
	<div class="mb-6 flex flex-wrap items-center justify-between gap-3">
		<div>
			<h1 class="text-text text-lg font-semibold tracking-tight">{job.name}</h1>
			<p class="text-text-muted mt-0.5 text-sm">
				{job.enabled ? job.schedule : "manual only"}
				· {job.kind === "exec" ? "host command" : describeCronJobTarget(job)}
				{#if job.lastRunAt}
					· last run {timeAgo(job.lastRunAt)}
				{/if}
			</p>
		</div>
		<form
			action="{runsHref}?/runNow"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't queue that run.",
					loading: "Queueing the run",
					onSuccess: async () => {
						if (page.url.pathname !== runsHref) {
							await goto(runsHref);
						}
						await getCronJobRuns(job.id).refresh();
					},
					success: "Run queued : its output follows under Runs.",
				}),
			)}
		>
			<Button size="sm" type="submit" variant="outline">
				<Play class="size-4" />
				Run now
			</Button>
		</form>
	</div>

	<TabNav active={activeTabId} {tabs}>
		{@render children()}
	</TabNav>
</div>
