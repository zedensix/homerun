<script lang="ts">
	import { resolve } from "$app/paths";
	import { Archive, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import type { Snippet } from "svelte";

	import { backupHeadline } from "#lib/backup/volume-state.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { BackupSummary } from "#lib/services/backup/summary.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		/** Buttons that replace "Back up now", for a tab about something else. */
		actions?: Snippet;
		active: "destinations" | "history" | "volumes";
		children: Snippet;
		summary: BackupSummary;
	}

	const { actions: ownActions, active, children, summary }: Props = $props();

	const tabs = [
		{ href: resolve("backups"), id: "volumes", label: "Volumes" },
		{ href: resolve("backups/history"), id: "history", label: "History" },
		{
			href: resolve("s3-destinations"),
			id: "destinations",
			label: "Destinations",
		},
	];

	let pending = $state(false);
	let pruneForm = $state<HTMLFormElement | undefined>();
</script>

{#snippet actions()}
	{#if ownActions}
		{@render ownActions()}
	{:else if summary.backedUp > 0}
		{#if summary.prunable}
			<RowMenu label="More backup actions">
				<DropdownMenu.Item onSelect={() => pruneForm?.requestSubmit()}>
					<Trash2 class="size-4" />Clean up old backups
				</DropdownMenu.Item>
			</RowMenu>
		{/if}
		<form
			action="{resolve('backups')}?/runAll"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't queue the backups.",
					loading: "Queueing every backup",
					onSettled: () => {
						pending = false;
					},
					onStart: () => {
						pending = true;
					},
					success: (result) =>
						`${result?.queued} ${result?.queued === 1 ? "backup" : "backups"} queued. Follow them in History.`,
				}),
			)}
		>
			<Button disabled={pending} type="submit"
				><Archive class="size-4" />Back up now</Button
			>
		</form>
	{/if}
{/snippet}

<form
	bind:this={pruneForm}
	action="{resolve('backups')}?/prune"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't clean up the old backups.",
			loading: "Queueing the cleanup",
			success: "Cleanup queued. Follow it in the job queue.",
		}),
	)}
></form>

<div class="page">
	<PageHeader {actions} description={backupHeadline(summary)} title="Backups" />
	<TabNav {active} {tabs}>{@render children()}</TabNav>
</div>
