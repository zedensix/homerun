<script lang="ts">
	import { Button } from "@zedensix/ui/button";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import DangerRow from "#lib/components/data/danger-row.svelte";
	import MailAliasFields from "#lib/components/mail/alias-fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let saving = $state(false);
	let deleteDialogOpen = $state(false);
	let deleteForm: HTMLFormElement | undefined = $state();

	const label = $derived(
		data.alias.localPart
			? data.alias.address
			: `Anything @${data.alias.domain}`,
	);
</script>

<div class="page">
	<PageHeader
		description={data.alias.localPart
			? "Mail sent to it is forwarded."
			: "Catches everything on the domain that has no mailbox or alias."}
		title={label}
	/>
	<PageSection title="Settings">
		<form
			id="alias-settings"
			action="?/update"
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				queuedJobToast({
					error: "Couldn't save the alias.",
					loading: "Saving the alias",
					onSettled: () => {
						saving = false;
					},
					onStart: () => {
						saving = true;
					},
					success: "Alias saved.",
				}),
			)}
		>
			{#if form?.error}
				<p class="text-bad">{form.error}</p>
			{/if}
			<MailAliasFields values={data.alias} />
		</form>
		<div><SaveButton form="alias-settings" pending={saving} /></div>
	</PageSection>

	<PageSection title="Danger zone">
		<div>
			<DangerRow
				description="Mail to it bounces from then on, unless a catch-all takes it."
				title="Delete this alias"
			>
				<form
					action="?/delete"
					method="POST"
					bind:this={deleteForm}
					{@attach enhanced(
						enhanceToast({
							error: "Couldn't delete the alias.",
							loading: "Deleting the alias",
							success: "Alias deleted.",
						}),
					)}
				>
					<Button
						onclick={() => (deleteDialogOpen = true)}
						type="button"
						variant="destructive">Delete alias</Button
					>
				</form>
			</DangerRow>
		</div>
	</PageSection>
</div>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Delete alias"
	description={`Delete ${label}?`}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete alias"
/>
