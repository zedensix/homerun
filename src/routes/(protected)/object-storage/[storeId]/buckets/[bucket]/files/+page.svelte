<script lang="ts">
	import { resolve } from "$app/paths";
	import {
		ChevronRight,
		Download,
		File,
		Folder,
		FolderPlus,
		Trash2,
		Upload,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import DeleteDialog from "#lib/components/data/delete-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import { inputClass } from "#lib/components/form-styles.js";
	import TableFrame from "#lib/components/table/frame.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatBytes, timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set(`Object storage · ${data.bucket}`));

	const filesHref = $derived(
		resolve("/(protected)/object-storage/[storeId]/buckets/[bucket]/files", {
			bucket: data.bucket,
			storeId: data.storeId,
		}),
	);
	const downloadHref = $derived(
		resolve(
			"/(protected)/object-storage/[storeId]/buckets/[bucket]/files/download",
			{ bucket: data.bucket, storeId: data.storeId },
		),
	);

	let folderName = $state("");
	let picked = $state(0);
	let uploading = $state(false);
	let deleteDialog = $state<ReturnType<typeof DeleteDialog>>();

	function folderHref(prefix: string): string {
		return prefix
			? `${filesHref}?${new URLSearchParams({ prefix })}`
			: filesHref;
	}
</script>

<div class="flex flex-col gap-5">
	<div class="flex flex-wrap items-center gap-3">
		<nav
			aria-label="Folder"
			class="flex min-w-0 flex-1 flex-wrap items-center gap-1"
		>
			<a class="text-text-muted hover:text-text" href={folderHref("")}
				>{data.bucket}</a
			>
			{#each data.trail as crumb (crumb.prefix)}
				<ChevronRight class="text-text-subtle size-3.5" />
				<a
					class="text-text-muted hover:text-text"
					href={folderHref(crumb.prefix)}>{crumb.name}</a
				>
			{/each}
		</nav>
		<form
			class="flex items-center gap-2"
			action="?/newFolder"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't create the folder.",
					loading: "Creating the folder",
					onSuccess: () => {
						folderName = "";
					},
					success: "Folder created.",
				}),
			)}
		>
			<input name="prefix" type="hidden" value={data.prefix} />
			<input
				class="{inputClass} h-9 w-40"
				aria-label="New folder name"
				autocomplete="off"
				name="name"
				placeholder="New folder"
				bind:value={folderName}
			/>
			<Button disabled={!folderName} type="submit" variant="outline">
				<FolderPlus class="size-4" />
				Create
			</Button>
		</form>
		<form
			class="flex items-center gap-2"
			action="?/upload"
			enctype="multipart/form-data"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't upload.",
					loading: "Uploading",
					onSettled: () => {
						uploading = false;
					},
					onStart: () => {
						uploading = true;
					},
					onSuccess: () => {
						picked = 0;
					},
					reset: true,
					success: (result) =>
						`Uploaded ${String(result?.uploaded ?? "")} file(s).`,
				}),
			)}
		>
			<input name="prefix" type="hidden" value={data.prefix} />
			<input
				class="text-text-muted file:bg-surface-2 file:text-text max-w-56 text-xs file:mr-2 file:rounded-md file:border-0 file:px-2 file:py-1"
				aria-label="Files to upload"
				multiple
				name="files"
				onchange={(event) => {
					picked = event.currentTarget.files?.length ?? 0;
				}}
				type="file"
			/>
			<Button disabled={picked === 0 || uploading} type="submit">
				<Upload class="size-4" />
				Upload
			</Button>
		</form>
	</div>

	{#if data.listing.folders.length === 0 && data.listing.objects.length === 0}
		<EmptyState
			icon={Folder}
			subtitle="Upload files or create a folder here."
			title={data.prefix ? "This folder is empty" : "This bucket is empty"}
		/>
	{:else}
		<TableFrame label="Files" minWidth="35rem">
			<thead>
				<tr>
					<th class="w-[56%]" scope="col">Name</th>
					<th class="w-[14%]" scope="col">Size</th>
					<th class="w-[16%]" scope="col">Changed</th>
					<th class="w-[14%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each data.listing.folders as folder (folder)}
					<tr data-row>
						<th scope="row">
							<a class="flex items-center gap-3" href={folderHref(folder)}>
								<Folder class="text-text-subtle size-4 shrink-0" />
								<span class="text-text font-medium wrap-anywhere"
									>{folder.slice(data.prefix.length)}</span
								>
							</a>
						</th>
						<td colspan="3"></td>
					</tr>
				{/each}
				{#each data.listing.objects as object (object.key)}
					<tr class="[&>*]:py-1!" data-row>
						<th scope="row">
							<span class="flex items-center gap-3">
								<File class="text-text-subtle size-4 shrink-0" />
								<span class="text-text font-medium wrap-anywhere"
									>{object.key.slice(data.prefix.length)}</span
								>
							</span>
						</th>
						<td class="whitespace-nowrap">{formatBytes(object.size)}</td>
						<td class="whitespace-nowrap">
							{object.lastModified ? timeAgo(object.lastModified) : ""}
						</td>
						<td>
							<div class="flex items-center justify-end gap-1">
								<Button
									class="text-text-muted"
									aria-label="Download {object.key}"
									href="{downloadHref}?{new URLSearchParams({
										key: object.key,
									})}"
									size="icon"
									variant="ghost"
								>
									<Download class="size-4" />
								</Button>
								<RowMenu class="ml-0" label="Actions for {object.key}">
									<DropdownMenu.Item
										onSelect={() =>
											deleteDialog?.ask({ id: object.key, name: object.key })}
										variant="destructive"
									>
										<Trash2 class="size-4" />Delete
									</DropdownMenu.Item>
								</RowMenu>
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}

	{#if data.listing.nextToken}
		<div class="flex justify-end gap-2">
			<Button href={folderHref(data.prefix)} variant="outline"
				>First page</Button
			>
			<Button
				href="{filesHref}?{new URLSearchParams({
					prefix: data.prefix,
					token: data.listing.nextToken,
				})}"
				variant="outline"
			>
				Next page
			</Button>
		</div>
	{/if}
</div>

<DeleteDialog
	bind:this={deleteDialog}
	description={(name) => `Delete ${name}? There's no getting it back.`}
	error="Couldn't delete the file."
	field="key"
	loading="Deleting the file"
	success="File deleted."
	title="Delete this file?"
/>
