<script lang="ts">
	import { Button } from "@zedensix/ui/button";

	import CopyButton from "#lib/components/copy/button.svelte";
	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import MailCredentials from "#lib/components/mail/credentials.svelte";
	import MailMailboxStorage from "#lib/components/mail/mailbox-storage.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let sending = $state(false);
	const host = $derived(data.hostname ?? "mail.example.com");
	const smtpEnv = $derived(
		[
			`SMTP_HOST=${host}`,
			"SMTP_PORT=587",
			"SMTP_SECURE=false",
			`SMTP_USER=${data.mailbox.address}`,
			"SMTP_PASSWORD=<the password set for it>",
			`SMTP_FROM=${data.mailbox.address}`,
		].join("\n"),
	);
</script>

{#if data.mailbox.kind === "noreply"}
	<PageSection
		description="Give these to an app so it can send from this address. Mail sent to it is refused."
		title="Sending details"
	>
		{#snippet action()}
			<CopyButton
				label="the SMTP settings as env"
				text="Copy as env"
				value={smtpEnv}
			/>
		{/snippet}
		<MailCredentials
			items={[
				{ copy: true, label: "Host", value: host },
				{ label: "Port", value: "587 (STARTTLS) or 465 (SSL/TLS)" },
				{
					copy: true,
					label: "Username and From",
					value: data.mailbox.address,
				},
				{
					label: "Password",
					value: "The one set for it, change it in Settings",
				},
			]}
		/>
	</PageSection>
{:else}
	<PageSection
		description="What to type into a mail app."
		title="Sign-in details"
	>
		<MailCredentials
			items={[
				{ copy: true, label: "Username", value: data.mailbox.address },
				{ copy: true, label: "Server", value: host },
				{ label: "Incoming (IMAP)", value: "Port 993, SSL/TLS" },
				{
					label: "Outgoing (SMTP)",
					value: "Port 465, SSL/TLS, or 587, STARTTLS",
				},
			]}
		/>
	</PageSection>

	<MailMailboxStorage contents={data.contents} />
{/if}

<PageSection
	description="Send it to an address elsewhere, or to a checker like mail-tester.com, to see that mail arrives and isn't marked as spam."
	title="Send a test email"
>
	<form
		action="?/sendTest"
		class="flex flex-wrap items-end gap-3"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't send the test email.",
				loading: "Handing the message to the mail server",
				onSettled: () => {
					sending = false;
				},
				onStart: () => {
					sending = true;
				},
				success: (result) =>
					typeof result?.recipient === "string"
						? `Queued for ${result.recipient}. Check its inbox, and the Server tab's queue if it doesn't show up.`
						: "Test email queued.",
			}),
		)}
	>
		<div class="min-w-64 flex-1">
			<label class={labelClass} for="mailTestRecipient">Send to</label>
			<input
				id="mailTestRecipient"
				class={inputClass}
				autocomplete="email"
				name="recipient"
				placeholder="you@example.com"
				required
				type="email"
			/>
		</div>
		<Button disabled={sending} type="submit" variant="outline">Send</Button>
	</form>
</PageSection>
