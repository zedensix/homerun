<script lang="ts">
	import { FolderKanban, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { Spinner } from "@zedensix/ui/spinner";
	import { Textarea } from "@zedensix/ui/textarea";
	import { onMount, tick } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import DeleteVolumesOption from "#lib/components/delete-volumes-option.svelte";
	import ActionRow from "#lib/components/delivery/action-row.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import IconPicker from "#lib/components/icon-picker.svelte";
	import Mark from "#lib/components/mark.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import DeleteOverview from "./delete-overview.svelte";

	const { data, form } = $props();
	const stack = $derived(data.stack);

	onMount(() => title.set(`${stack.name} · Settings`));

	let renaming = $state(false);
	let deleteDialogOpen = $state(false);
	let deleteForm = $state<HTMLFormElement | null>(null);
	let deleting = $state(false);
	let forceDelete = $state(false);
	let deleteVolumes = $state(false);
	const busy = $derived(data.deleteOverview.jobs.length > 0);
	let forceDeleteDialogOpen = $state(false);
	let detachError = $state("");
	let parentId = $derived(stack.parentId ?? "");
	let icon = $derived(stack.icon ?? "");
	let savingIcon = $state(false);
	let moving = $state(false);
</script>

<PageSection title="Stack">
	<form
		id="stack-details"
		action="?/rename"
		class="flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Saving the stack",
				onSettled: () => {
					renaming = false;
				},
				onStart: () => {
					renaming = true;
				},
				success: "Saved.",
			}),
		)}
	>
		{#if form?.error}
			<Alert>{form.error}</Alert>
		{/if}
		<div class="grid gap-6 sm:grid-cols-2">
			<Field for="name" label="Name">
				<Input id="name" name="name" required type="text" value={stack.name} />
			</Field>
			<Field
				for="slug"
				hint="Starts the address of every service in it, from its next deploy."
				label="Short name"
			>
				<Input
					class="font-mono text-[0.8125rem]"
					id="slug"
					name="slug"
					pattern={"[a-z0-9-]{1,63}"}
					required
					type="text"
					value={stack.slug}
				/>
			</Field>
			<Field
				class="col-span-full"
				for="description"
				label="Description"
				optional
			>
				<Textarea
					class="resize-none"
					id="description"
					name="description"
					rows={2}
					value={stack.description ?? ""}
				/>
			</Field>
		</div>
		<div>
			<SaveButton form="stack-details" pending={renaming} />
		</div>
	</form>
</PageSection>

<PageSection title="Icon">
	<form
		id="stack-icon"
		action="?/updateIcon"
		class="flex flex-col gap-5"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the icon.",
				loading: "Saving the icon",
				onSettled: () => {
					savingIcon = false;
				},
				onStart: () => {
					savingIcon = true;
				},
				success: "Saved.",
			}),
		)}
	>
		<input name="icon" type="hidden" value={icon} />
		<Mark
			class="size-14"
			glyph={FolderKanban}
			icon={icon || null}
			name={stack.name}
		/>
		<IconPicker icons={data.icons} storedWith="stack" bind:icon />
		<div>
			<SaveButton form="stack-icon" pending={savingIcon} />
		</div>
	</form>
</PageSection>

<PageSection
	description="It shows inside that stack's page. Addresses stay the same."
	title="Inside another stack"
>
	<form
		id="stack-parent"
		action="?/move"
		class="flex flex-col gap-5"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't move the stack.",
				loading: "Moving the stack",
				onSettled: () => {
					moving = false;
				},
				onStart: () => {
					moving = true;
				},
				success: "Stack moved.",
			}),
		)}
	>
		<input name="parentId" type="hidden" value={parentId} />
		<Field class="max-w-100" for="parentId" label="Parent stack">
			<SelectRoot type="single" bind:value={parentId}>
				<SelectTrigger class="w-full" id="parentId">
					{data.parentOptions.find((o) => o.id === parentId)?.path ?? "None"}
				</SelectTrigger>
				<SelectContent>
					<SelectItem label="None" value="" />
					{#each data.parentOptions as option (option.id)}
						<SelectItem label={option.path} value={option.id} />
					{/each}
				</SelectContent>
			</SelectRoot>
		</Field>
		<div>
			<SaveButton form="stack-parent" pending={moving} />
		</div>
	</form>
</PageSection>

<PageSection class="gap-2" title="Danger zone">
	<div>
		<ActionRow
			description="Every service in it and their containers go too. This can't be undone."
			title="Delete this stack"
		>
			<form
				action="?/delete"
				method="POST"
				bind:this={deleteForm}
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't delete the stack.",
						loading: "Deleting the stack",
						onFailure: (result) => {
							deleting = false;
							if (result?.detachFailed && !forceDelete) {
								detachError = String(result.error ?? "");
								forceDeleteDialogOpen = true;
							}
							forceDelete = false;
						},
						onStart: () => {
							deleting = true;
						},
						success: "Stack deleted.",
					}),
				)}
			>
				<input
					name="force"
					type="hidden"
					value={forceDelete ? "true" : "false"}
				/>
				<input
					name="deleteVolumes"
					type="hidden"
					value={deleteVolumes ? "true" : "false"}
				/>
				<Button
					disabled={deleting}
					onclick={() => {
						deleteVolumes = false;
						deleteDialogOpen = true;
					}}
					type="button"
					variant="destructive"
				>
					{#if deleting}
						<Spinner />
					{:else}
						<Trash2 class="size-4" />
					{/if}
					Delete stack
				</Button>
			</form>
		</ActionRow>
	</div>
</PageSection>

<ConfirmDialog
	confirmLabel={busy ? "Force delete" : "Delete stack"}
	confirmPhrase={stack.name}
	description="This can't be undone. Here's what goes:"
	onConfirm={async () => {
		forceDelete = busy;
		await tick();
		deleteForm?.requestSubmit();
	}}
	title="Delete {stack.name}?"
	bind:open={deleteDialogOpen}
>
	<DeleteOverview {deleteVolumes} overview={data.deleteOverview} />
	{#if data.deleteOverview.volumes.length > 0}
		<DeleteVolumesOption bind:checked={deleteVolumes} />
	{/if}
</ConfirmDialog>

<ConfirmDialog
	confirmLabel="Delete anyway"
	description={`${detachError} Deleting anyway cancels any job still running for it and removes Homerun's records for this stack : any workload still on the host has to be removed by hand.`}
	onConfirm={async () => {
		forceDelete = true;
		await tick();
		deleteForm?.requestSubmit();
	}}
	title="Delete the stack anyway?"
	bind:open={forceDeleteDialogOpen}
/>
