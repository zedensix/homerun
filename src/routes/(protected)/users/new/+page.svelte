<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Input } from "@zedensix/ui/input";
	import { onMount, untrack } from "svelte";

	import { CUSTOM_ROLE, ROLE_OPTIONS } from "#lib/auth/permissions.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsChoice from "#lib/components/settings/choice.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("Add someone"));

	const roles = ROLE_OPTIONS.filter((option) => option.value !== CUSTOM_ROLE);

	let role = $state<string>("developer");
	let invite = $state(untrack(() => data.smtpEnabled));
	let submitting = $state(false);
</script>

<div class="page">
	<PageHeader title="Add someone" />

	<SettingsForm
		id="new-user"
		action="{resolve('users')}?/{invite ? 'invite' : 'createDirect'}"
		disabled={submitting}
		submitLabel={invite ? "Send invite" : "Create user"}
		{@attach enhanced((input) =>
			enhanceToast({
				error: invite ? "Couldn't send the invite." : "Couldn't add them.",
				loading: invite ? "Sending invite" : "Creating user",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				onSuccess: () => void goto(resolve("users")),
				success: invite ? "Invite sent." : "User created.",
			})(input),
		)}
	>
		<SettingsFields>
			<SettingsField for="name" label="Name">
				<Input id="name" name="name" required type="text" />
			</SettingsField>
			<SettingsField
				for="email"
				hint={invite
					? undefined
					: `They pick a password the first time they sign in with it${data.smtpEnabled ? ", after a code we email them" : ""}`}
				label="Email"
			>
				<Input id="email" name="email" required type="email" />
			</SettingsField>
		</SettingsFields>
		<SettingsToggles>
			<SettingsToggle
				disabled={!data.smtpEnabled}
				hint={data.smtpEnabled
					? "A link to set up their account, good for 7 days"
					: "Needs an email server, under Settings"}
				id="sendInvite"
				label="Email them an invite"
				bind:checked={invite}
			/>
		</SettingsToggles>
		<PageSection title="Role">
			<SettingsChoice
				label="Role"
				name="role"
				options={roles.map(({ description, label, value }) => ({
					hint: description,
					label,
					value,
				}))}
				bind:value={role}
			/>
		</PageSection>
	</SettingsForm>
</div>
