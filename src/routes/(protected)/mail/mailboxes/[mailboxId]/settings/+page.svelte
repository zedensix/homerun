<script lang="ts">
	import { Button } from "@zedensix/ui/button";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import DangerRow from "#lib/components/data/danger-row.svelte";
	import MailMailboxFields from "#lib/components/mail/mailbox-fields.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import PasswordField from "#lib/components/password/field.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let saving = $state(false);
	let changingPassword = $state(false);
	let password = $state("");
	let deleteDialogOpen = $state(false);
	let deleteForm: HTMLFormElement | undefined = $state();
</script>

<PageSection
	title={data.mailbox.kind === "noreply" ? "Noreply address" : "Mailbox"}
>
	<form
		id="mailbox-settings"
		action="?/update"
		class="flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			queuedJobToast({
				error: "Couldn't save the mailbox.",
				loading: "Saving the mailbox",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: "Mailbox saved.",
			}),
		)}
	>
		{#if form?.action === "update" && form.error}
			<p class="text-bad">{form.error}</p>
		{/if}
		<MailMailboxFields
			kind={data.mailbox.kind}
			owners={data.owners}
			values={data.mailbox}
		/>
	</form>
	<div><SaveButton form="mailbox-settings" pending={saving} /></div>
</PageSection>

<PageSection
	description={data.mailbox.kind === "noreply"
		? "Apps that send from it need the new one."
		: "Mail apps signed in with the old one have to sign in again."}
	title="Password"
>
	<form
		id="mailbox-password"
		action="?/password"
		class="sm:w-1/2"
		method="POST"
		{@attach enhanced(
			queuedJobToast({
				error: "Couldn't change the password.",
				loading: "Changing the password",
				onSettled: () => {
					changingPassword = false;
				},
				onStart: () => {
					changingPassword = true;
				},
				onSuccess: () => {
					password = "";
				},
				success: "Password changed.",
			}),
		)}
	>
		<PasswordField
			autocomplete="new-password"
			id="mailNewPassword"
			label="New password"
			name="password"
			placeholder="At least 10 characters"
			bind:value={password}
		/>
	</form>
	<div>
		<SaveButton
			disabled={!password}
			form="mailbox-password"
			label="Change password"
			pending={changingPassword}
		/>
	</div>
</PageSection>

<PageSection title="Danger zone">
	<div>
		<DangerRow
			description="It stops receiving mail and everything it holds is deleted."
			title="Delete this address"
		>
			<form
				action="?/delete"
				method="POST"
				bind:this={deleteForm}
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't delete the mailbox.",
						loading: "Deleting the mailbox",
						success: "Mailbox deleted.",
					}),
				)}
			>
				<Button
					onclick={() => (deleteDialogOpen = true)}
					type="button"
					variant="destructive">Delete address</Button
				>
			</form>
		</DangerRow>
	</div>
</PageSection>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Delete mailbox"
	confirmPhrase={data.mailbox.address}
	description={`Delete ${data.mailbox.address}? Its mail is wiped from the server. This can't be undone.`}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete mailbox"
/>
