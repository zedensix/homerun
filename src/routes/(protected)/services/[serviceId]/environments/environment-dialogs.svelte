<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import { Textarea } from "@zedensix/ui/textarea";

	import CheckBox from "#lib/components/check-box.svelte";
	import { labelClass } from "#lib/components/form-styles.js";
	import ResponsiveDialog from "#lib/components/responsive-dialog.svelte";
	import Segmented from "#lib/components/segmented.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface EditableEnvironment {
		domains: string[];
		environmentName: string | null;
		id: string;
		primaryDomain: string | null;
		ref: string;
	}

	interface Props {
		/** The ref a new environment starts from: the service's own. */
		defaultRef: string;
		/** Names to offer, without the ones in use. */
		presets: string[];
		/** What an environment runs: a branch or an image tag. */
		refLabel: string;
	}

	const { defaultRef, presets, refLabel }: Props = $props();

	let createOpen = $state(false);
	let creating = $state(false);
	let createForm = $state<HTMLFormElement>();
	let newName = $state("");
	let deployNow = $state(true);

	let editOpen = $state(false);
	let saving = $state(false);
	let editForm = $state<HTMLFormElement>();
	let editing = $state<EditableEnvironment | null>(null);

	/** Opens the form for a new environment on the first free name. */
	export function openCreate() {
		newName = presets[0] ?? "";
		createOpen = true;
	}

	/** Opens the form of an existing environment. */
	export function openEdit(environment: EditableEnvironment) {
		editing = environment;
		editOpen = true;
	}
</script>

{#snippet refField(id: string, value: string)}
	<div>
		<label class={labelClass} for={id}>{refLabel}</label>
		<Input {id} name="ref" required type="text" {value} />
	</div>
{/snippet}

{#snippet domainField(id: string, value: string)}
	<div>
		<label class={labelClass} for={id}>Domain (optional)</label>
		<Input
			{id}
			name="domain"
			placeholder="staging.example.com"
			type="text"
			{value}
		/>
	</div>
{/snippet}

{#snippet overridesField(id: string, hint: string)}
	<div>
		<label class={labelClass} for={id}>Its own variables (optional)</label>
		<Textarea
			class="font-mono text-[0.8125rem]"
			{id}
			name="envOverrides"
			placeholder="DATABASE_URL=postgres://staging-db/app"
			rows={3}
		/>
		<p class="text-text-subtle mt-1.5 text-xs">{hint}</p>
	</div>
{/snippet}

<ResponsiveDialog
	loading={creating}
	onsubmit={() => createForm?.requestSubmit()}
	size="sm"
	submitLabel="Create"
	title="New environment"
	bind:open={createOpen}
>
	<form
		bind:this={createForm}
		action="?/createEnvironment"
		class="flex flex-col gap-5 p-1"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't create the environment.",
				loading: "Creating the environment",
				onSettled: () => {
					creating = false;
				},
				onStart: () => {
					creating = true;
				},
				onSuccess: () => {
					createOpen = false;
				},
				success: (result) => {
					const outcome = result as
						{ created?: string; deployed?: boolean } | undefined;
					return `${outcome?.created ?? "Environment"} created${outcome?.deployed ? ", first deploy queued" : ""}.`;
				},
			}),
		)}
	>
		{#if presets.length > 0}
			<Segmented
				active={newName}
				label="Common names"
				onSelect={(name) => (newName = name)}
				segments={presets.map((name) => ({ id: name, label: name }))}
			/>
		{/if}
		<div>
			<label class={labelClass} for="environmentName">Name</label>
			<Input
				id="environmentName"
				name="name"
				placeholder="staging"
				required
				type="text"
				bind:value={newName}
			/>
		</div>
		{@render refField("environmentRef", defaultRef)}
		{@render domainField("environmentDomain", "")}
		{@render overridesField(
			"environmentOverrides",
			"One KEY=value a line, over a copy of this service's variables.",
		)}
		<CheckBox
			helperText="Turn it off to set it up first."
			id="environmentDeploy"
			label="Deploy it now"
			name="deploy"
			bind:checked={deployNow}
		/>
	</form>
</ResponsiveDialog>

<ResponsiveDialog
	description="Changes apply on its next deploy."
	loading={saving}
	onsubmit={() => editForm?.requestSubmit()}
	size="sm"
	submitLabel="Save"
	title="Edit {editing?.environmentName ?? 'environment'}"
	bind:open={editOpen}
>
	{#if editing}
		<form
			bind:this={editForm}
			action="?/updateEnvironment"
			class="flex flex-col gap-5 p-1"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the environment.",
					loading: "Saving the environment",
					onSettled: () => {
						saving = false;
					},
					onStart: () => {
						saving = true;
					},
					onSuccess: () => {
						editOpen = false;
					},
					success: "Environment saved.",
				}),
			)}
		>
			<input name="environmentId" type="hidden" value={editing.id} />
			{@render refField("editRef", editing.ref)}
			{@render domainField(
				"editDomain",
				editing.primaryDomain ?? editing.domains[0] ?? "",
			)}
			{@render overridesField(
				"editOverrides",
				"One KEY=value a line, over the variables it has now.",
			)}
		</form>
	{/if}
</ResponsiveDialog>
