<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import MailCredentials from "#lib/components/mail/credentials.svelte";
	import MailSelfTest from "#lib/components/mail/self-test.svelte";
	import MailServerAddress from "#lib/components/mail/server-address.svelte";
	import MailServerRun from "#lib/components/mail/server-run.svelte";
	import MailWebmail from "#lib/components/mail/webmail.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { MAIL_PORTS } from "#lib/mail/index.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let addingVolume = $state(false);

	const status = $derived(data.mailStatus);
</script>

<MailServerRun {status} />
<MailSelfTest />
<MailServerAddress relay={data.relay} {status} />

<PageSection
	description={data.dataVolume
		? data.dataVolume.backupEnabled
			? "All mail is backed up on its volume's schedule."
			: "All mail lives in one volume, and its backups are off."
		: "All mail lives in one Docker volume that nothing backs up yet."}
	title="Backups"
>
	{#snippet action()}
		{#if data.dataVolume}
			<Button
				href={resolve("/(protected)/storage/[volumeId]", {
					volumeId: data.dataVolume.id,
				})}
				variant="outline">Open the volume</Button
			>
		{:else}
			<form
				action="?/addDataVolume"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't add the volume to Storage.",
						loading: "Adding the mail volume to Storage",
						onSettled: () => {
							addingVolume = false;
						},
						onStart: () => {
							addingVolume = true;
						},
						success: "Added. Set its schedule and destination here.",
					}),
				)}
			>
				<Button disabled={addingVolume} type="submit" variant="outline"
					>Add to Storage</Button
				>
			</form>
		{/if}
	{/snippet}
	<p class="text-text-muted">
		Turn the mail server off before restoring a backup.
	</p>
</PageSection>

<PageSection
	description="What to type into a mail app. The username is always the full address."
	title="Mail app settings"
>
	<MailCredentials
		items={[
			{
				copy: true,
				label: "Server",
				value: status.hostname ?? "mail.example.com",
			},
			{ label: "Incoming (IMAP)", value: "Port 993, SSL/TLS" },
			{
				label: "Outgoing (SMTP)",
				value: "Port 465, SSL/TLS, or 587, STARTTLS",
			},
			{
				label: "Open ports",
				value: MAIL_PORTS.map((entry) => entry.port).join(", "),
			},
		]}
	/>
</PageSection>

<MailWebmail clients={data.webmail} error={form?.error} {status} />
