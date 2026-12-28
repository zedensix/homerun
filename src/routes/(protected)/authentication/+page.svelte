<script lang="ts">
	import { resolve } from "$app/paths";
	import { Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SignInShell from "#lib/components/settings/sign-in-shell.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { saveToast } from "#lib/ui/toast.js";

	import MethodList from "./method-list.svelte";

	const { data } = $props();
</script>

<SignInShell active="methods">
	{#snippet action()}
		<Button href={resolve("authentication/new")}>
			<Plus class="size-4" />
			Add a provider
		</Button>
	{/snippet}

	<MethodList
		emailSignIn={data.emailSignIn}
		providers={data.providers}
		smtpEnabled={data.smtpEnabled}
	/>

	<PageSection
		description="What the sign-in page offers first."
		title="Preferred methods"
	>
		<SettingsForm
			id="preferred-sign-in"
			action="?/preferredSignIn"
			{@attach enhanced(saveToast("Preferred sign-in methods"))}
		>
			<SettingsToggles>
				{#each data.signInMethods as option (option.method)}
					<SettingsToggle
						checked={data.preferredSignInMethods.includes(option.method)}
						hint={option.hint}
						id="preferred-{option.method}"
						label={option.label}
						name="preferred:{option.method}"
					/>
				{/each}
			</SettingsToggles>
		</SettingsForm>
	</PageSection>

	<PageSection
		description="For every account, admins included. Anyone who doesn't have it yet must set it up on their next visit. API keys and the CLI aren't affected."
		title="Requirements"
	>
		<SettingsForm
			id="sign-in-requirements"
			action="?/securityPolicy"
			{@attach enhanced(saveToast("Sign-in requirements"))}
		>
			<SettingsToggles>
				<SettingsToggle
					checked={data.securityPolicy.requireTwoFactor}
					hint="A code from an authenticator app after the password"
					id="requireTwoFactor"
					label="Require two-factor authentication"
					name="requireTwoFactor"
				/>
				<SettingsToggle
					checked={data.securityPolicy.requirePasskey}
					hint="At least one on every account"
					id="requirePasskey"
					label="Require a passkey"
					name="requirePasskey"
				/>
			</SettingsToggles>
		</SettingsForm>
	</PageSection>
</SignInShell>
