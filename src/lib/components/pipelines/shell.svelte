<script lang="ts">
	import { resolve } from "$app/paths";
	import { Plus, RefreshCw, Workflow } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import type { Snippet } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { RepositoryPipelines } from "#lib/services/pipeline.service.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";

	interface Props {
		active: "repositories" | "runs";
		children: Snippet;
		repositories: RepositoryPipelines[];
	}

	const { active, children, repositories }: Props = $props();

	const anyEnabled = $derived(
		repositories.some((row) => row.repository.pipelinesEnabled),
	);

	let form = $state<HTMLFormElement | null>(null);
	let syncing = $state(false);

	const tabs = [
		{ href: resolve("pipelines"), id: "runs", label: "Runs" },
		{
			href: resolve("pipelines/repositories"),
			id: "repositories",
			label: "Repositories",
		},
	];
</script>

<form
	bind:this={form}
	action="{resolve('pipelines')}?/syncAll"
	class="hidden"
	method="POST"
	{@attach enhanced(
		queuedJobToast({
			error: "Couldn't queue the syncs.",
			loading: "Queueing a sync of every repository",
			onSettled: () => {
				syncing = false;
			},
			onStart: () => {
				syncing = true;
			},
			success: (result) =>
				`Queued ${result?.queued ?? 0} ${result?.queued === 1 ? "sync" : "syncs"}.`,
		}),
	)}
></form>

<div class="page">
	<PageHeader
		description="CI runs of the repositories you watch."
		title="Pipelines"
	>
		{#snippet actions()}
			{#if anyEnabled}
				<RowMenu label="More actions">
					<DropdownMenu.Item
						disabled={syncing}
						onSelect={() => form?.requestSubmit()}
					>
						<RefreshCw class="size-4" />
						Sync all now
					</DropdownMenu.Item>
				</RowMenu>
			{/if}
			<Button href={resolve("pipelines/new")}
				><Plus class="size-4" />Watch a repository</Button
			>
		{/snippet}
	</PageHeader>

	{#if repositories.length === 0}
		<EmptyState
			icon={Workflow}
			subtitle="Pick one from a connected git provider to follow its CI here."
			title="No repository watched yet"
		/>
	{:else}
		<TabNav {active} {tabs}>{@render children()}</TabNav>
	{/if}
</div>
