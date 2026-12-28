<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { ExternalLink, RefreshCw } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";

	import Alert from "#lib/components/alert.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import { GIT_PROVIDER_KIND_LABELS } from "#lib/git/provider-kinds.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";

	const { data, children } = $props();
	const repo = $derived(data.repository);

	$effect(() => {
		title.set(repo.fullName);
	});

	const overviewHref = $derived(
		resolve("/(protected)/pipelines/[repositoryId]", { repositoryId: repo.id }),
	);

	const tabs = $derived([
		{ href: overviewHref, id: "overview", label: "Runs" },
		{
			href: resolve("/(protected)/pipelines/[repositoryId]/settings", {
				repositoryId: repo.id,
			}),
			id: "settings",
			label: "Settings",
		},
	]);

	const summary = $derived(
		[
			!repo.pipelinesEnabled
				? "Sync is off."
				: repo.pipelinesSyncedAt
					? `Synced ${timeAgo(repo.pipelinesSyncedAt)}.`
					: "Not synced yet.",
			data.linkedServices.length
				? `Linked to ${data.linkedServices.map((linked) => linked.name).join(", ")}.`
				: null,
		]
			.filter(Boolean)
			.join(" "),
	);

	let syncing = $state(false);
</script>

{#if page.params.runId}
	{@render children()}
{:else}
	<div class="page">
		<PageHeader description={summary} title={repo.fullName}>
			{#snippet actions()}
				<Button
					href={repo.webUrl}
					rel="noopener noreferrer"
					target="_blank"
					variant="outline"
				>
					<ExternalLink class="size-4" />
					Open on {GIT_PROVIDER_KIND_LABELS[repo.providerKind]}
				</Button>
				<form
					action="{overviewHref}?/sync"
					method="POST"
					{@attach enhanced(
						queuedJobToast({
							error: "Couldn't queue the sync.",
							loading: "Queueing the sync",
							onSettled: () => {
								syncing = false;
							},
							onStart: () => {
								syncing = true;
							},
							success: "Sync queued.",
						}),
					)}
				>
					<Button disabled={syncing} type="submit">
						{#if syncing}<Spinner />{:else}<RefreshCw class="size-4" />{/if}
						Sync now
					</Button>
				</form>
			{/snippet}
		</PageHeader>

		{#if repo.pipelinesError}
			<Alert title="The last sync failed.">{repo.pipelinesError}</Alert>
		{/if}

		<TabNav
			active={page.url.pathname.endsWith("/settings") ? "settings" : "overview"}
			{tabs}
		>
			{@render children()}
		</TabNav>
	</div>
{/if}
