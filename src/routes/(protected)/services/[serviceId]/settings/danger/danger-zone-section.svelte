<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";
	import { tick } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import DeleteVolumesOption from "#lib/components/delete-volumes-option.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import type { ActiveJob } from "#lib/services/service/lifecycle.service.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		activeJobs: ActiveJob[];
		name: string;
	}

	const { activeJobs, name }: Props = $props();
	const busy = $derived(activeJobs.length > 0);

	let deleteDialogOpen = $state(false);
	let deleteForm = $state<HTMLFormElement | null>(null);
	let deleting = $state(false);
	let forceDelete = $state(false);
	let deleteVolumes = $state(false);
	let forceDeleteDialogOpen = $state(false);
	let detachError = $state("");
</script>

<PageSection description="None of this can be undone." title="Danger zone">
	<SettingsToggles>
		<SettingRow
			hint="Stops and removes its container, and erases its deployment history."
			label="Delete this service"
		>
			<form
				action="?/delete"
				method="POST"
				bind:this={deleteForm}
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't delete the service.",
						loading: "Deleting the service",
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
						success: "Service deleted.",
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
						Deleting…
					{:else}
						Delete service
					{/if}
				</Button>
			</form>
		</SettingRow>
	</SettingsToggles>
</PageSection>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel={busy ? "Force delete" : "Delete service"}
	confirmPhrase={name}
	description={`Deleting "${name}" stops and removes its container and erases its deployment history. This can't be undone.`}
	onConfirm={async () => {
		forceDelete = busy;
		await tick();
		deleteForm?.requestSubmit();
	}}
	title="Delete service"
>
	{#if busy}
		<Alert title="Still running for this service" variant="warning">
			<ul class="list-disc pl-4">
				{#each activeJobs as entry (entry.id)}
					<li>{entry.title}</li>
				{/each}
			</ul>
			<p class="mt-1">
				Force deleting cancels them first. Anything they already started on the
				host may need removing by hand.
			</p>
		</Alert>
	{/if}
	<DeleteVolumesOption bind:checked={deleteVolumes} />
</ConfirmDialog>

<ConfirmDialog
	bind:open={forceDeleteDialogOpen}
	confirmLabel="Delete anyway"
	description={`${detachError} Deleting anyway cancels any job still running for it and removes Homerun's record of "${name}" : if its workload still exists on the host, remove it yourself.`}
	onConfirm={async () => {
		forceDelete = true;
		await tick();
		deleteForm?.requestSubmit();
	}}
	title="Delete the record anyway?"
/>
