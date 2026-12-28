<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Play } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import PageHeader from "#lib/components/page/header.svelte";
	import State from "#lib/components/status/state.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import { describeCronJobTarget } from "#lib/cron/job-script.js";
	import { getCronJobRuns } from "#lib/remote/cron-runs.remote.js";
	import { scheduleWords } from "#lib/scheduling/entries.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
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
		{ href: runsHref, id: "runs", label: "Runs" },
		{
			href: resolve("/(protected)/cron-jobs/[cronJobId]/configuration", {
				cronJobId: job.id,
			}),
			id: "configuration",
			label: "Configuration",
		},
		{
			href: resolve("/(protected)/cron-jobs/[cronJobId]/settings", {
				cronJobId: job.id,
			}),
			id: "settings",
			label: "Settings",
		},
	]);

	const summary = $derived(
		[
			job.enabled ? scheduleWords(job.schedule) : "Runs only when you start it",
			job.kind === "exec" ? "on this server" : describeCronJobTarget(job),
		].join(", "),
	);

	const activeTabId = $derived(
		tabs.findLast((tab) => page.url.pathname.startsWith(tab.href))?.id ?? "",
	);
</script>

{#if page.params.runId}
	{@render children()}
{:else}
	<div class="page">
		<PageHeader description={job.description ?? summary} title={job.name}>
			{#snippet aside()}
				{#if !job.enabled}<State label="Paused" tone="off" />{/if}
			{/snippet}
			{#snippet actions()}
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
							success: "Run queued.",
						}),
					)}
				>
					<Button type="submit"><Play class="size-4" />Run now</Button>
				</form>
			{/snippet}
		</PageHeader>

		{#if job.description}<p class="text-text-muted -mt-4">{summary}</p>{/if}

		<TabNav active={activeTabId} {tabs}>
			{@render children()}
		</TabNav>
	</div>
{/if}
