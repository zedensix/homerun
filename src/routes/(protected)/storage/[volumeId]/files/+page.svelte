<script lang="ts">
	import { goto } from "$app/navigation";
	import {
		ArrowLeft,
		ChevronRight,
		File,
		FilePlus,
		Folder,
		FolderPlus,
		KeyRound,
		Link2,
		Trash2,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import CodeEditor from "#lib/components/code/editor.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import SaveButton from "#lib/components/save-button.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { parentPath } from "#lib/storage/volume-files.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatBytes, timeAgo } from "#lib/ui/formatting.js";
	import { languageFor } from "#lib/ui/highlight.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();
	const vol = $derived(data.volume);

	onMount(() => title.set(`${vol.name} · Files`));

	const dirHref = (path: string) =>
		path ? `?path=${encodeURIComponent(path)}` : "?";
	const fileHref = (path: string) => `?file=${encodeURIComponent(path)}`;

	const crumbs = $derived.by(() => {
		const segments = data.path ? data.path.split("/") : [];
		return segments.map((name, index) => ({
			name,
			path: segments.slice(0, index + 1).join("/"),
		}));
	});

	let content = $derived(
		data.file && data.file.editable ? data.file.content : "",
	);
	let saving = $state(false);

	let createOpen = $state(false);
	let createKind = $state<"directory" | "file">("file");
	let createName = $state("");
	let chmodOpen = $state(false);
	let chmodMode = $state("");
	let deleteOpen = $state(false);
	let target = $state({ kind: "file", name: "", path: "" });
	let deleteForm = $state<HTMLFormElement | null>(null);

	function openCreate(kind: "directory" | "file") {
		createKind = kind;
		createName = "";
		createOpen = true;
	}

	function openChmod(entry: {
		kind: string;
		mode: string;
		name: string;
		path: string;
	}) {
		target = entry;
		chmodMode = entry.mode;
		chmodOpen = true;
	}

	function openDelete(entry: { kind: string; name: string; path: string }) {
		target = entry;
		deleteOpen = true;
	}
</script>

{#if data.error}
	<Alert title="Couldn't open that">
		{data.error}
		{#snippet actions()}
			<Button href={dirHref(data.path)} size="sm" variant="outline">Back</Button
			>
		{/snippet}
	</Alert>
{/if}

{#if data.file}
	{const file = $derived(data.file)}
	<div class="flex flex-col gap-5">
		<div class="flex flex-wrap items-center gap-3">
			<Button href={dirHref(parentPath(file.path))} size="sm" variant="ghost">
				<ArrowLeft class="size-4" />
				Back
			</Button>
			<span class="text-text min-w-0 font-mono text-xs break-all"
				>/{file.path}</span
			>
			<span class="text-text-subtle text-xs">{formatBytes(file.size)}</span>
		</div>
		{#if file.editable}
			<form
				id="volume-file"
				action="?/save"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't save the file.",
						loading: "Saving the file",
						onSettled: () => {
							saving = false;
						},
						onStart: () => {
							saving = true;
						},
						success:
							"Saved. Restart the services using this volume to pick it up.",
					}),
				)}
			>
				<input name="path" type="hidden" value={file.path} />
				<CodeEditor
					aria-label="File content"
					language={languageFor(file.path)}
					name="content"
					bind:value={content}
				/>
			</form>
			<div><SaveButton form="volume-file" pending={saving} /></div>
		{:else}
			<p class="text-text-muted">
				This isn't a text file, so it can't be edited here.
			</p>
		{/if}
	</div>
{:else if data.listing}
	<div class="flex flex-col gap-5">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<nav aria-label="Folder" class="flex flex-wrap items-center gap-1">
				<a class="text-text-muted hover:text-text" href={dirHref("")}
					>{vol.name}</a
				>
				{#each crumbs as crumb (crumb.path)}
					<ChevronRight class="text-text-subtle size-3.5" />
					<a class="text-text-muted hover:text-text" href={dirHref(crumb.path)}>
						{crumb.name}
					</a>
				{/each}
			</nav>
			{#if !data.listing.isFile}
				<div class="flex gap-2">
					<Button onclick={() => openCreate("file")} variant="outline">
						<FilePlus class="size-4" />
						New file
					</Button>
					<Button onclick={() => openCreate("directory")} variant="outline">
						<FolderPlus class="size-4" />
						New folder
					</Button>
				</div>
			{/if}
		</div>
		{#if data.listing.entries.length === 0}
			<p class="text-text-muted py-6">This folder is empty.</p>
		{:else}
			<TableFrame label="Files" minWidth="35rem">
				<thead>
					<tr>
						<th class="w-[58%]" scope="col">Name</th>
						<th class="w-[16%]" scope="col">Size</th>
						<th class="w-[18%]" scope="col">Changed</th>
						<th class="w-[8%]" scope="col"
							><span class="sr-only">Actions</span></th
						>
					</tr>
				</thead>
				<tbody>
					{#each data.listing.entries as entry (entry.path)}
						{const Icon = $derived(
							entry.kind === "directory"
								? Folder
								: entry.kind === "link"
									? Link2
									: File,
						)}
						<tr class="[&>*]:py-1!" data-row>
							<th scope="row">
								<a
									class="flex min-w-0 items-center gap-3"
									href={entry.kind === "directory"
										? dirHref(entry.path)
										: fileHref(entry.path)}
								>
									<Icon class="text-text-subtle size-4 shrink-0" />
									<span class="text-text truncate font-medium"
										>{entry.name}</span
									>
								</a>
							</th>
							<td class="whitespace-nowrap">
								{entry.kind === "directory" ? "" : formatBytes(entry.size)}
							</td>
							<td class="whitespace-nowrap">{timeAgo(entry.modifiedAt)}</td>
							<td class="text-right">
								<RowMenu label="Actions for {entry.name}">
									<DropdownMenu.Item onSelect={() => openChmod(entry)}>
										<KeyRound class="size-4" />Change permissions
									</DropdownMenu.Item>
									{#if entry.path}
										<DropdownMenu.Separator />
										<DropdownMenu.Item
											onSelect={() => openDelete(entry)}
											variant="destructive"
										>
											<Trash2 class="size-4" />Delete
										</DropdownMenu.Item>
									{/if}
								</RowMenu>
							</td>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
		{/if}
	</div>
{/if}

<Dialog.Root bind:open={createOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title
				>{createKind === "directory" ? "New folder" : "New file"}</Dialog.Title
			>
			<Dialog.Description>In /{data.path}</Dialog.Description>
		</Dialog.Header>
		<form
			action="?/create"
			class="space-y-4"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't create it.",
					loading:
						createKind === "directory"
							? "Creating the folder"
							: "Creating the file",
					onSuccess: async (result) => {
						createOpen = false;
						if (result?.kind === "file" && typeof result.path === "string") {
							await goto(fileHref(result.path));
						}
					},
					success: (result) =>
						result?.kind === "directory" ? "Folder created." : "File created.",
				}),
			)}
		>
			<input name="dir" type="hidden" value={data.path} />
			<input name="kind" type="hidden" value={createKind} />
			<div>
				<label class={labelClass} for="entry-name">Name</label>
				<input
					id="entry-name"
					class={inputClass}
					autocomplete="off"
					name="name"
					pattern="[^/]+"
					placeholder={createKind === "directory" ? "conf.d" : "config.yaml"}
					required
					bind:value={createName}
				/>
			</div>
			<Dialog.Footer>
				<Button
					onclick={() => (createOpen = false)}
					type="button"
					variant="outline">Cancel</Button
				>
				<Button type="submit">Create</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={chmodOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Change permissions</Dialog.Title>
			<Dialog.Description>/{target.path || target.name}</Dialog.Description>
		</Dialog.Header>
		<form
			action="?/chmod"
			class="space-y-4"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't change the permissions.",
					loading: "Changing the permissions",
					onSuccess: () => {
						chmodOpen = false;
					},
					success: (result) =>
						`Mode set to ${String(result?.mode ?? chmodMode)}.`,
				}),
			)}
		>
			<input name="path" type="hidden" value={target.path} />
			<div>
				<label class={labelClass} for="entry-mode">Octal mode</label>
				<input
					id="entry-mode"
					class="{inputClass} font-mono"
					autocomplete="off"
					inputmode="numeric"
					maxlength="4"
					name="mode"
					pattern={"[0-7]{3,4}"}
					placeholder="644"
					required
					title="3 or 4 octal digits, like 644 or 0755"
					bind:value={chmodMode}
				/>
			</div>
			<Dialog.Footer>
				<Button
					onclick={() => (chmodOpen = false)}
					type="button"
					variant="outline">Cancel</Button
				>
				<Button type="submit">Apply</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<form
	bind:this={deleteForm}
	action="?/delete"
	hidden
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't delete it.",
			loading: "Deleting",
			success: "Deleted.",
		}),
	)}
>
	<input name="path" type="hidden" value={target.path} />
</form>

<ConfirmDialog
	bind:open={deleteOpen}
	confirmLabel="Delete"
	description={target.kind === "directory"
		? `Delete the folder "${target.name}" and everything in it? This can't be undone.`
		: `Delete "${target.name}"? This can't be undone.`}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete {target.kind === 'directory' ? 'folder' : 'file'}"
/>
