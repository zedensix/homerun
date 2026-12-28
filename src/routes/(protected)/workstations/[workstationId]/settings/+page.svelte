<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Stethoscope, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount, untrack } from "svelte";
	import { toast } from "svelte-sonner";

	import Alert from "#lib/components/alert.svelte";
	import CheckBox from "#lib/components/check-box.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import DevcontainerDetection from "#lib/components/devcontainer-detection.svelte";
	import LoginWallSection from "#lib/components/login-wall-section.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SelfTestChecks from "#lib/components/self-test-checks.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import WorkstationContainerFields from "#lib/components/workstation/container-fields.svelte";
	import WorkstationEditorFields from "#lib/components/workstation/editor-fields.svelte";
	import WorkstationGitFields from "#lib/components/workstation/git-fields.svelte";
	import WorkstationRepoFields from "#lib/components/workstation/repo-fields.svelte";
	import { testWorkstation } from "#lib/remote/workstations.remote.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast, toastError } from "#lib/ui/toast.js";
	import {
		appendDevcontainerForm,
		type DevcontainerConfig,
		mergeDevcontainerForm,
	} from "#lib/workstation/devcontainer.js";
	import type { WorkstationCheck } from "#lib/workstation/self-test.js";

	const { data, form } = $props();
	const ws = $derived(data.workstation);

	onMount(() => title.set(`${ws.name} · Settings`));

	type Section =
		"container" | "editor" | "general" | "git" | "preset" | "repository";

	let saving = $state<Section | null>(null);
	let savedPresetId = $state<string | null>(null);

	function sectionToast(section: Section, label: string) {
		return enhanceToast({
			error: "Check the form for errors.",
			loading: `Saving ${label}`,
			onSettled: () => {
				saving = null;
			},
			onStart: () => {
				saving = section;
			},
			success:
				section === "general"
					? "Saved."
					: "Saved. Start the workstation again to apply it.",
		});
	}

	let current = $state(untrack(() => ({ ...data.workstation })));
	let applied = $state(0);
	let repo = $state({ branch: "", gitUrl: "" });
	let editorForm = $state<HTMLFormElement>();
	let containerForm = $state<HTMLFormElement>();
	let devcontainerForm = $state<HTMLFormElement | null>(null);

	function applyDevcontainerConfig(config: DevcontainerConfig) {
		const formData = new FormData(editorForm ?? undefined);
		for (const [key, value] of new FormData(containerForm ?? undefined)) {
			formData.append(key, value);
		}
		current = mergeDevcontainerForm(formData, current, config);
		applied += 1;
		devcontainerForm?.requestSubmit();
	}

	let deleting = $state(false);
	let deleteVolume = $state(false);
	let deleteDialogOpen = $state(false);
	let deleteForm = $state<HTMLFormElement | null>(null);

	let checks = $state<WorkstationCheck[] | null>(null);
	let testing = $state(false);

	async function selfTestCallback() {
		testing = true;
		try {
			checks = await testWorkstation(ws.id);
		} finally {
			testing = false;
		}
		const failed = checks.filter((check) => !check.ok).length;
		if (failed > 0) {
			throw new Error(
				failed === 1 ? "1 check failed." : `${failed} checks failed.`,
			);
		}
	}

	function handleSelfTest() {
		return toast.promise(selfTestCallback(), {
			error: (error) => toastError(error, "Couldn't run the self-test."),
			loading: "Testing the workstation",
			success: "Every check passed.",
		});
	}
</script>

<div class="flex flex-col gap-11">
	{#if form?.error}<Alert>{form.error}</Alert>{/if}

	<SettingsForm
		id="ws-general"
		action="?/general"
		disabled={saving === "general"}
		{@attach enhanced(sectionToast("general", "the name"))}
	>
		<PageSection title="General">
			<Fields>
				<Field
					for="name"
					hint="Its address, {data.hostname}, and where it runs can't change."
					label="Name"
				>
					<Input id="name" name="name" required type="text" value={ws.name} />
				</Field>
			</Fields>
		</PageSection>
	</SettingsForm>

	<SettingsForm
		id="ws-repository"
		action="?/repository"
		disabled={saving === "repository"}
		{@attach enhanced(sectionToast("repository", "the repository"))}
	>
		<WorkstationRepoFields
			onrepochange={(gitUrl, branch) => {
				repo = { branch, gitUrl };
			}}
			providers={data.gitProviders}
			values={ws}
		/>
	</SettingsForm>

	<DevcontainerDetection
		branch={repo.branch}
		gitUrl={repo.gitUrl}
		onapply={applyDevcontainerConfig}
		target="the Editor and Container sections, saved right away"
	/>

	<form
		bind:this={devcontainerForm}
		class="hidden"
		action="?/devcontainer"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the dev container config.",
				loading: "Saving the dev container config",
				onSubmit: ({ formData }) => appendDevcontainerForm(formData, current),
				success: "Saved. Start the workstation again to apply it.",
			}),
		)}
	></form>

	<SettingsForm
		id="ws-editor"
		action="?/editor"
		disabled={saving === "editor"}
		bind:ref={editorForm}
		{@attach enhanced(sectionToast("editor", "the editor"))}
	>
		{#key applied}
			<WorkstationEditorFields values={current} />
		{/key}
	</SettingsForm>

	<SettingsForm
		id="ws-git"
		action="?/git"
		disabled={saving === "git"}
		{@attach enhanced(sectionToast("git", "the git setup"))}
	>
		<WorkstationGitFields providers={data.gitProviders} values={ws} />
	</SettingsForm>

	<LoginWallSection
		action="?/loginWall"
		authError={form?.authError}
		dashboardOrigin={data.wall.dashboardOrigin}
		emailSignIn={data.wall.emailSignIn}
		oauthProviders={data.wall.oauthProviders}
		subject="workstation"
		svc={{ ...ws, dnsResolvable: true }}
		title="Login wall"
		users={data.wall.users}
	/>

	<SettingsForm
		id="ws-container"
		action="?/container"
		disabled={saving === "container"}
		bind:ref={containerForm}
		{@attach enhanced(sectionToast("container", "the container"))}
	>
		{#key applied}
			<WorkstationContainerFields values={current} />
		{/key}
	</SettingsForm>

	<SettingsForm
		id="ws-preset"
		action="?/savePreset"
		disabled={saving === "preset"}
		submitLabel="Save as preset"
		{@attach enhanced(
			enhanceToast({
				action: {
					label: "Open",
					onClick: () => {
						if (savedPresetId) {
							void goto(
								resolve("/(protected)/workstations/presets/[presetId]", {
									presetId: savedPresetId,
								}),
							);
						}
					},
				},
				error: "Couldn't save the preset.",
				loading: "Saving as a preset",
				onSettled: () => {
					saving = null;
				},
				onStart: () => {
					saving = "preset";
				},
				onSuccess: (result) => {
					savedPresetId =
						typeof result?.presetId === "string" ? result.presetId : null;
				},
				success: "Saved as a preset.",
			}),
		)}
	>
		<PageSection
			description="Keeps this workstation's saved settings to start new ones from."
			title="Preset"
		>
			<Fields>
				<Field for="presetName" label="Preset name">
					<Input
						id="presetName"
						name="presetName"
						required
						type="text"
						value={ws.name}
					/>
				</Field>
				<Field for="presetDescription" label="Description">
					<Input id="presetDescription" name="presetDescription" type="text" />
				</Field>
			</Fields>
		</PageSection>
	</SettingsForm>

	<PageSection
		description="Checks that it runs, that its address resolves and that the proxy reaches the IDE with a valid certificate."
		title="Self-test"
	>
		{#if checks}<SelfTestChecks {checks} />{/if}
		<div>
			<Button disabled={testing} onclick={handleSelfTest} variant="outline">
				<Stethoscope class="size-4" />Run self-test
			</Button>
		</div>
	</PageSection>

	<PageSection
		description="Deleting it removes the container. The home directory stays unless you ask."
		title="Danger zone"
	>
		<div class="border-border border-t">
			<CheckBox
				helperText="Everything under {ws.homePath}, uncommitted work included."
				id="deleteVolume"
				label="Also delete the home directory"
				name="deleteVolume"
				bind:checked={deleteVolume}
			/>
		</div>
		<form
			action="?/delete"
			method="POST"
			bind:this={deleteForm}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't delete the workstation.",
					loading: "Deleting the workstation",
					onSettled: () => {
						deleting = false;
					},
					onStart: () => {
						deleting = true;
					},
					success: "Workstation deleted.",
				}),
			)}
		>
			<input
				name="volume"
				type="hidden"
				value={deleteVolume ? "true" : "false"}
			/>
			<Button
				disabled={deleting}
				onclick={() => {
					deleteDialogOpen = true;
				}}
				type="button"
				variant="destructive"
			>
				<Trash2 class="size-4" />Delete workstation
			</Button>
		</form>
	</PageSection>
</div>

<ConfirmDialog
	confirmLabel="Delete workstation"
	description={deleteVolume
		? "The container and its home volume are removed. Uncommitted work is lost. This can't be undone."
		: "The container is removed. Its home volume stays on the host."}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete {ws.name}?"
	bind:open={deleteDialogOpen}
/>
