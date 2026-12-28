<script lang="ts">
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import { authClient } from "#lib/auth/client.js";
	import PageSection from "#lib/components/page/section.svelte";
	import PasskeyPanel from "#lib/components/passkey-panel.svelte";
	import PasswordField from "#lib/components/password/field.svelte";
	import SetPasswordPanel from "#lib/components/set-password-panel.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import TwoFactorPanel from "#lib/components/two-factor-panel.svelte";
	import { title } from "#lib/store/title.js";
	import {
		getPasswordStrength,
		getPasswordStrengthMeta,
	} from "#lib/ui/formatting.js";
	import { toastError } from "#lib/ui/toast.js";

	import ConnectedAccountsSection from "./connected-accounts-section.svelte";
	import DeleteAccountDialog from "./delete-account-dialog.svelte";

	const { data } = $props();

	onMount(() => title.set("Security"));

	let currentPassword = $state("");
	let newPassword = $state("");
	let confirmPassword = $state("");
	let passwordLoading = $state(false);

	const passwordStrength = $derived(getPasswordStrength(newPassword));
	const strengthMeta = $derived(getPasswordStrengthMeta(passwordStrength));

	async function changePasswordCallback(e: SubmitEvent) {
		e.preventDefault();
		if (newPassword.length < 12) {
			throw new Error("New password must be at least 12 characters.");
		}
		if (newPassword !== confirmPassword) {
			throw new Error("Passwords do not match.");
		}
		passwordLoading = true;
		try {
			const { error } = await authClient.changePassword({
				currentPassword,
				newPassword,
				revokeOtherSessions: true,
			});
			if (error) {
				currentPassword = "";
				throw new Error(error.message ?? "Could not change password.");
			}
			currentPassword = "";
			newPassword = "";
			confirmPassword = "";
		} finally {
			passwordLoading = false;
		}
	}

	function changePassword(e: SubmitEvent) {
		return toast.promise(changePasswordCallback(e), {
			error: (error) => toastError(error, "Could not change password."),
			loading: "Changing your password",
			success: "Password changed. Other sessions have been signed out.",
		});
	}
</script>

<PageSection
	description={data.hasPassword
		? "Changing it signs you out everywhere else."
		: undefined}
	title="Password"
>
	{#if data.hasPassword}
		<SettingsForm
			id="change-password"
			disabled={passwordLoading ||
				!currentPassword ||
				!newPassword ||
				!confirmPassword}
			onsubmit={changePassword}
			submitLabel="Update password"
		>
			<SettingsFields>
				<PasswordField
					autocomplete="current-password"
					id="currentPassword"
					label="Current password"
					required
					bind:value={currentPassword}
				/>
				<div>
					<PasswordField
						autocomplete="new-password"
						id="newPassword"
						label="New password"
						placeholder="At least 12 characters"
						required
						bind:value={newPassword}
					/>
					{#if newPassword}
						<p class="text-text-subtle mt-1.5 text-xs">
							Strength:
							<span class="font-medium {strengthMeta.text}"
								>{strengthMeta.label}</span
							>
						</p>
					{/if}
				</div>
				<div>
					<PasswordField
						autocomplete="new-password"
						id="confirmPassword"
						label="Confirm new password"
						placeholder=""
						required
						bind:value={confirmPassword}
					/>
					{#if confirmPassword && confirmPassword !== newPassword}
						<p class="text-bad mt-1.5 text-xs">Passwords don't match.</p>
					{/if}
				</div>
			</SettingsFields>
		</SettingsForm>
	{:else}
		<SetPasswordPanel email={data.email} emailEnabled={data.smtpEnabled} />
	{/if}
</PageSection>

<PageSection
	description="Asks for a code from an authenticator app after your password."
	title="Two-factor authentication"
>
	<TwoFactorPanel
		enabled={data.twoFactorEnabled}
		hasPassword={data.hasPassword}
	/>
</PageSection>

<PageSection
	description="Sign in with your fingerprint, face, a security key or your password manager."
	title="Passkeys"
>
	<PasskeyPanel passkeys={data.passkeys} />
</PageSection>

{#if data.providers.length > 0}
	<ConnectedAccountsSection
		hasPassword={data.hasPassword}
		providers={data.providers}
	/>
{/if}

<PageSection title="Danger zone">
	<div class="border-border border-y">
		<SettingRow
			hint="Everything you created is handed over to another admin. This can't be undone"
			label="Delete account"
		>
			<DeleteAccountDialog />
		</SettingRow>
	</div>
</PageSection>
