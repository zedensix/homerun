<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";

	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { getSetupStatus } from "#lib/remote/setup.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	const setup = getSetupStatus();
	const issues = $derived(setup.current?.issuesByField ?? {});
</script>

<SettingsForm
	id="smtp-settings"
	action="?/updateSmtp"
	{@attach enhanced((input) => {
		const test = input.action.search === "?/sendTest";
		return enhanceToast({
			error: test
				? "Couldn't send the test email."
				: "Check the form for errors.",
			loading: test
				? `Sending a test email to ${data.user.email}`
				: "Saving SMTP settings",
			success: test
				? `Test email sent to ${data.user.email}.`
				: "SMTP settings saved.",
		})(input);
	})}
>
	<SettingsHeading title="Email" />
	<SettingsFields>
		<SettingsField for="smtpHost" issue={issues.smtpHost} label="SMTP server">
			<Input
				id="smtpHost"
				name="smtpHost"
				placeholder={data.envDefaults.smtpHost ?? "smtp.example.com"}
				type="text"
				value={data.settings.smtpHost ?? ""}
			/>
		</SettingsField>
		<SettingsField for="smtpPort" label="Port">
			<Input
				id="smtpPort"
				name="smtpPort"
				placeholder={data.envDefaults.smtpPort?.toString() ?? "587"}
				type="text"
				value={data.settings.smtpPort ?? ""}
			/>
		</SettingsField>
		<SettingsField for="smtpUser" label="Username">
			<Input
				id="smtpUser"
				name="smtpUser"
				placeholder={data.envDefaults.smtpUser ?? ""}
				type="text"
				value={data.settings.smtpUser ?? ""}
			/>
		</SettingsField>
		<SettingsField
			for="smtpPassword"
			hint={data.settings.smtpPasswordEnc
				? "Leave blank to keep the current one"
				: undefined}
			label="Password"
		>
			<Input
				id="smtpPassword"
				autocomplete="new-password"
				name="smtpPassword"
				type="password"
			/>
		</SettingsField>
		<SettingsField for="smtpFrom" label="From address">
			<Input
				id="smtpFrom"
				name="smtpFrom"
				placeholder={data.envDefaults.smtpFrom ?? "no-reply@example.com"}
				type="text"
				value={data.settings.smtpFrom ?? ""}
			/>
		</SettingsField>
	</SettingsFields>
	<SettingsToggles>
		<SettingsToggle
			checked={data.settings.smtpEnabled ?? false}
			hint="For invites, sign-in codes and alerts"
			id="smtpEnabled"
			label="Send email through this server"
			name="smtpEnabled"
		/>
		<SettingsToggle
			checked={data.settings.smtpSecure ?? false}
			id="smtpSecure"
			label="Connect over TLS"
			name="smtpSecure"
		/>
	</SettingsToggles>
	{#snippet actions()}
		<Button
			formaction="?/sendTest"
			title="Goes to {data.user.email}, with the saved settings"
			type="submit"
			variant="outline"
		>
			Send a test
		</Button>
	{/snippet}
</SettingsForm>
