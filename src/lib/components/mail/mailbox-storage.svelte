<script lang="ts">
	import { Eraser } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import Meter from "#lib/components/meter.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { MailFolder, MailQuota } from "#lib/mail/doveadm.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatBytes } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		contents: { folders: MailFolder[]; quota: MailQuota } | null;
	}

	const { contents }: Props = $props();

	let emptyDialogOpen = $state(false);
	let pendingFolder = $state("");
	let emptyForm: HTMLFormElement | undefined = $state();

	const percent = $derived(
		contents?.quota.limitBytes
			? Math.min(
					100,
					Math.round(
						(contents.quota.usedBytes / contents.quota.limitBytes) * 100,
					),
				)
			: null,
	);
	const totalMessages = $derived(
		contents?.folders.reduce((sum, folder) => sum + folder.messages, 0) ?? 0,
	);
	const totalUnseen = $derived(
		contents?.folders.reduce((sum, folder) => sum + folder.unseen, 0) ?? 0,
	);

	function requestEmpty(folder: string) {
		pendingFolder = folder;
		emptyDialogOpen = true;
	}
</script>

<PageSection
	description={contents
		? `${totalMessages} messages, ${totalUnseen} unread.`
		: "Shown once the mail server runs and something was received."}
	title="Storage"
>
	{#snippet action()}
		{#if contents && percent === null}
			<span class="text-text-muted"
				>{formatBytes(contents.quota.usedBytes)} used</span
			>
		{/if}
	{/snippet}
	{#if contents}
		{#if percent !== null && contents.quota.limitBytes}
			<Meter
				label="Space used"
				{percent}
				value="{formatBytes(contents.quota.usedBytes)} of {formatBytes(
					contents.quota.limitBytes,
				)}"
			/>
		{/if}
		<form
			action="?/emptyFolder"
			method="POST"
			bind:this={emptyForm}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't empty the folder.",
					loading: "Emptying the folder",
					success: (result) =>
						typeof result?.folder === "string"
							? `${result.folder} emptied.`
							: "Folder emptied.",
				}),
			)}
		>
			<input name="folder" type="hidden" value={pendingFolder} />
		</form>
		<TableFrame label="Folders" minWidth="30rem">
			<thead>
				<tr>
					<th class="w-[40%]" scope="col">Folder</th>
					<th class="w-[18%]" scope="col">Messages</th>
					<th class="w-[16%]" scope="col">Unread</th>
					<th class="w-[16%]" scope="col">Size</th>
					<th class="w-[10%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each contents.folders as folder (folder.name)}
					<tr data-row>
						<th class="text-text font-semibold" scope="row">{folder.name}</th>
						<td>{folder.messages}</td>
						<td>{folder.unseen}</td>
						<td>{formatBytes(folder.sizeBytes)}</td>
						<td>
							<RowMenu
								disabled={folder.messages === 0}
								label="Actions for {folder.name}"
							>
								<DropdownMenu.Item
									onSelect={() => requestEmpty(folder.name)}
									variant="destructive"
								>
									<Eraser class="size-4" />Empty
								</DropdownMenu.Item>
							</RowMenu>
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</PageSection>

<ConfirmDialog
	bind:open={emptyDialogOpen}
	confirmLabel="Empty folder"
	description={`Delete every message in ${pendingFolder}? This can't be undone.`}
	onConfirm={() => emptyForm?.requestSubmit()}
	title="Empty folder"
/>
