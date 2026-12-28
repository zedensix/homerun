<script lang="ts">
	import { AtSign } from "@lucide/svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import PasswordField from "#lib/components/password/field.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let passwords = $state<Record<string, string>>({});
	let saving = $state<Record<string, boolean>>({});
	const host = $derived(data.hostname ?? "mail.example.com");
</script>

{#if data.mailboxes.length === 0}
	<EmptyState
		icon={AtSign}
		subtitle="An admin can make a mailbox yours, on the Mail page."
		title="No mailbox of yours"
	/>
{/if}
{#each data.mailboxes as mailbox (mailbox.id)}
	<PageSection
		description={mailbox.kind === "noreply"
			? `Only sends. Apps sign in to SMTP at ${host} with it, so change the password in them too.`
			: `At ${host}: IMAP on 993, SMTP on 465 or 587. Mail apps have to sign in again after a change.`}
		title={mailbox.address}
	>
		<SettingsForm
			id="mailbox-password-{mailbox.id}"
			action="?/password"
			disabled={!passwords[mailbox.id] || saving[mailbox.id]}
			submitLabel="Change password"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't change the password.",
					loading: "Changing the password",
					onSettled: () => {
						saving[mailbox.id] = false;
					},
					onStart: () => {
						saving[mailbox.id] = true;
					},
					onSuccess: () => {
						passwords[mailbox.id] = "";
					},
					success: "Password changed. The mail server picks it up in a moment.",
				}),
			)}
		>
			<input name="mailboxId" type="hidden" value={mailbox.id} />
			<PasswordField
				autocomplete="new-password"
				id="mailboxPassword-{mailbox.id}"
				label="New password"
				name="password"
				placeholder="At least 10 characters"
				bind:value={passwords[mailbox.id]}
			/>
		</SettingsForm>
	</PageSection>
{/each}
