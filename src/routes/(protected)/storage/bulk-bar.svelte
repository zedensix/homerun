<script lang="ts">
	import type { SubmitFunction } from "$app/forms";
	import { CloudOff, CloudUpload, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import BulkActionBar from "#lib/components/bulk-action-bar.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import DeleteBackupsOption from "#lib/components/storage/delete-backups-option.svelte";
	import type { ListSelection } from "#lib/list/selection.svelte.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		/** Whether any selected volume has backups that could go with it. */
		backedUp: boolean;
		selection: ListSelection;
	}

	const { backedUp, selection }: Props = $props();

	let deleteBackups = $state(false);

	type BulkOp = "delete" | "disableBackup" | "enableBackup";

	const BULK_LABELS: Record<
		BulkOp,
		{ done: string; error: string; progressive: string }
	> = {
		delete: {
			done: "deleted",
			error: "delete",
			progressive: "Deleting",
		},
		disableBackup: {
			done: "no longer backed up",
			error: "turn off backups for",
			progressive: "Turning off backups for",
		},
		enableBackup: {
			done: "now backed up",
			error: "turn on backups for",
			progressive: "Turning on backups for",
		},
	};

	let bulkOp = $state<BulkOp>("enableBackup");
	let bulkPending = $state(false);
	let bulkDeleteDialogOpen = $state(false);
	let bulkForm = $state<HTMLFormElement | null>(null);
	let bulkDeleteSubmitter = $state<HTMLButtonElement | null>(null);

	function plural(count: number): string {
		return count === 1 ? "volume" : "volumes";
	}

	const bulkSubmit: SubmitFunction = (input) => {
		const label = BULK_LABELS[bulkOp];
		const count = selection.count;
		return enhanceToast({
			error: `Couldn't ${label.error} the selected ${plural(count)}.`,
			loading: `${label.progressive} ${count} ${plural(count)}`,
			onSettled: () => {
				bulkPending = false;
			},
			onStart: () => {
				bulkPending = true;
			},
			onSuccess: () => {
				selection.clear();
			},
			success: (result) => {
				const summary = result as
					{ failed?: number; skipped?: number; succeeded?: number } | undefined;
				const ok = summary?.succeeded ?? count;
				const parts = [`${ok} ${plural(ok)} ${label.done}`];
				if (summary?.skipped) {
					parts.push(
						`${summary.skipped} skipped (set a schedule and destination first)`,
					);
				}
				if (summary?.failed) {
					parts.push(`${summary.failed} failed`);
				}
				return `${parts.join(", ")}.`;
			},
		})(input);
	};
</script>

<BulkActionBar
	action="?/bulk"
	idField="volumeId"
	label={plural(selection.count)}
	pending={bulkPending}
	{selection}
	submit={bulkSubmit}
	bind:form={bulkForm}
>
	<input name="deleteBackups" type="hidden" value={deleteBackups ? "on" : ""} />
	<button
		class="hidden"
		name="op"
		type="submit"
		value="delete"
		bind:this={bulkDeleteSubmitter}
		aria-hidden="true"
		tabindex="-1"
	></button>
	<Button
		disabled={bulkPending}
		name="op"
		onclick={() => {
			bulkOp = "enableBackup";
		}}
		size="sm"
		type="submit"
		value="enableBackup"
		variant="outline"
	>
		<CloudUpload class="size-3.5" />
		Enable backups
	</Button>
	<Button
		disabled={bulkPending}
		name="op"
		onclick={() => {
			bulkOp = "disableBackup";
		}}
		size="sm"
		type="submit"
		value="disableBackup"
		variant="outline"
	>
		<CloudOff class="size-3.5" />
		Disable backups
	</Button>
	<Button
		disabled={bulkPending}
		onclick={() => {
			bulkOp = "delete";
			deleteBackups = false;
			bulkDeleteDialogOpen = true;
		}}
		size="sm"
		type="button"
		variant="destructive"
	>
		<Trash2 class="size-3.5" />
		Delete
	</Button>
</BulkActionBar>

<ConfirmDialog
	bind:open={bulkDeleteDialogOpen}
	confirmLabel="Delete {selection.count} {plural(selection.count)}"
	description={`Delete ${selection.count} selected ${plural(selection.count)}? Services using them will need a redeploy.`}
	onConfirm={() => bulkForm?.requestSubmit(bulkDeleteSubmitter ?? undefined)}
	title="Delete selected volumes"
>
	{#if backedUp}
		<DeleteBackupsOption
			label="Also delete their backups"
			bind:checked={deleteBackups}
		/>
	{/if}
</ConfirmDialog>
