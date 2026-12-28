<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import ActionRow from "#lib/components/delivery/action-row.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import IacScopePicker from "#lib/components/iac/scope-picker.svelte";
	import IacToolPicker from "#lib/components/iac/tool-picker.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let confirmOpen = $state(false);
	let deleteForm = $state<HTMLFormElement>();
	let saving = $state(false);
	let tool = $derived(data.project.tool);
	let scope = $derived(data.project.scope ?? "");
</script>

<PageSection title="Project">
	<form
		id="iac-project-settings"
		class="flex flex-col gap-6"
		action="?/update"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Saving the project",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: "Project saved.",
			}),
		)}
	>
		<div class="grid gap-6 sm:grid-cols-2">
			<Field for="iac-settings-name" label="Name">
				<Input
					id="iac-settings-name"
					autocomplete="off"
					name="name"
					required
					value={data.project.name}
				/>
			</Field>
			<Field for="iac-settings-scope" label="What it manages">
				<IacScopePicker
					id="iac-settings-scope"
					allowNone
					name="scope"
					scopes={data.scopes}
					bind:value={scope}
				/>
			</Field>
		</div>
		<IacToolPicker
			hint="Terraform and OpenTofu share one state. Moving to or from Pulumi doesn't convert it."
			name="tool"
			bind:value={tool}
		/>
	</form>
	<div>
		<SaveButton
			form="iac-project-settings"
			label="Save changes"
			pending={saving}
		/>
	</div>
</PageSection>

<PageSection class="gap-2" title="Danger zone">
	<form
		bind:this={deleteForm}
		action="?/delete"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't delete the project.",
				loading: "Deleting the project",
				onSuccess: () => goto(resolve("iac")),
				success: "Project deleted.",
			}),
		)}
	>
		<ActionRow
			description="Runs using its backend fail from then on. The state files stay in the bucket."
			title="Delete this project"
		>
			<Button
				onclick={() => {
					confirmOpen = true;
				}}
				type="button"
				variant="destructive"
			>
				Delete
			</Button>
		</ActionRow>
	</form>
</PageSection>

<ConfirmDialog
	bind:open={confirmOpen}
	confirmLabel="Delete"
	description="Homerun forgets the project, its versions and its lock. The state files stay in the bucket."
	onConfirm={() => deleteForm?.requestSubmit()}
	title={`Delete ${data.project.name}?`}
/>
