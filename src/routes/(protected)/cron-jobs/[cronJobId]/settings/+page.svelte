<script lang="ts">
	import { Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import Alert from "#lib/components/alert.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import CronJobSettingsFields from "#lib/components/cron-job/settings-fields.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();
	const job = $derived(data.job);

	let saving = $state(false);
	let deleteDialogOpen = $state(false);
	let deleteForm: HTMLFormElement | undefined = $state();
</script>

{#if form?.error}<Alert>{form.error}</Alert>{/if}

<SettingsForm
	id="cron-job-settings"
	action="?/update"
	disabled={saving}
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't save the settings.",
			loading: "Saving the settings",
			onSettled: () => {
				saving = false;
			},
			onStart: () => {
				saving = true;
			},
			success: "Settings saved.",
		}),
	)}
>
	<CronJobSettingsFields
		values={{
			description: job.description,
			enabled: job.enabled,
			name: job.name,
			schedule: job.schedule,
			timeoutSeconds: job.timeoutSeconds,
		}}
	/>
</SettingsForm>

<PageSection
	description="Deleting this cron job also deletes its run history."
	title="Danger zone"
>
	<form action="?/delete" bind:this={deleteForm} method="POST">
		<Button
			onclick={() => {
				deleteDialogOpen = true;
			}}
			type="button"
			variant="destructive"
		>
			<Trash2 class="size-4" />
			Delete cron job
		</Button>
	</form>
</PageSection>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Delete"
	confirmPhrase={job.name}
	description={`Delete "${job.name}"? Its run history goes with it.`}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete cron job"
/>
