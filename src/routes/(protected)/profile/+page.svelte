<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import { authClient } from "#lib/auth/client.js";
	import Mark from "#lib/components/mark.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { title } from "#lib/store/title.js";
	import { toastError } from "#lib/ui/toast.js";

	const { data } = $props();

	// Access layout-injected data via the session / parent
	const session = authClient.useSession();

	// Reactive references to the current user + profile from layout
	const user = $derived($session.data?.user ?? data.user);

	onMount(() => title.set("Profile"));

	let accountName = $derived(user?.name ?? "");
	let accountImage = $derived(user?.image ?? "");
	let accountEmail = $derived(user?.email ?? "");
	let accountLoading = $state(false);

	// Keep fields in sync if the session refreshes
	$effect(() => {
		if (user?.name && !accountLoading) {
			accountName = user.name;
		}
		if (!accountLoading) {
			accountImage = user?.image ?? "";
		}
	});

	const emailLocked = $derived(!!user?.emailVerified && !data.smtpEnabled);

	const emailHint = $derived.by(() => {
		if (emailLocked) {
			return "Verified. Changing it needs a confirmation link, so it's locked until Homerun can send email";
		}
		return user?.emailVerified
			? `Verified. To change it, follow the link we'll send to ${user.email}`
			: "Not verified. You also sign in with it, and it changes as soon as you save";
	});

	async function saveAccountCallback(e: SubmitEvent) {
		e.preventDefault();
		if (!accountName.trim()) {
			throw new Error("Display name cannot be empty.");
		}
		const newEmail = accountEmail.trim().toLowerCase();
		if (!newEmail) {
			throw new Error("Email cannot be empty.");
		}
		const emailChanged = newEmail !== user?.email;
		if (emailChanged && emailLocked) {
			throw new Error(
				"Changing a verified email needs SMTP configured in Settings → Email.",
			);
		}
		accountLoading = true;
		try {
			const { error } = await authClient.updateUser({
				image: accountImage.trim() || undefined,
				name: accountName.trim(),
			});
			if (error) {
				throw new Error(error.message ?? "Could not update account.");
			}
			if (!emailChanged) {
				return "Account updated.";
			}
			const { error: emailError } = await authClient.changeEmail({
				callbackURL: "/profile",
				newEmail,
			});
			if (emailError) {
				throw new Error(
					emailError.message ?? "Could not change the email address.",
				);
			}
			if (!user?.emailVerified) {
				return "Account updated.";
			}
			const pendingFrom = user.email;
			accountEmail = pendingFrom;
			return `Account updated. Confirm the change from the link sent to ${pendingFrom}.`;
		} finally {
			accountLoading = false;
		}
	}

	function saveAccount(e: SubmitEvent) {
		return toast.promise(saveAccountCallback(e), {
			error: (error) => toastError(error, "Could not update account."),
			loading: "Saving your account",
			success: (message) => message,
		});
	}
</script>

<SettingsForm id="account" disabled={accountLoading} onsubmit={saveAccount}>
	<div class="flex items-center gap-4">
		{#if accountImage}
			<img
				alt=""
				class="size-14 shrink-0 rounded-md object-cover"
				src={accountImage}
			/>
		{:else}
			<Mark class="size-14 text-xl" name={accountName || user?.name || "?"} />
		{/if}
		<SettingsField
			class="flex-1"
			for="accountImage"
			hint="A direct link to an image"
			label="Avatar"
		>
			<Input
				id="accountImage"
				placeholder="https://example.com/avatar.jpg"
				type="url"
				bind:value={accountImage}
			/>
		</SettingsField>
	</div>
	<SettingsFields>
		<SettingsField for="accountName" label="Name">
			<Input id="accountName" required type="text" bind:value={accountName} />
		</SettingsField>
		<SettingsField for="accountEmail" hint={emailHint} label="Email">
			<Input
				disabled={emailLocked}
				id="accountEmail"
				required
				type="email"
				bind:value={accountEmail}
			/>
		</SettingsField>
	</SettingsFields>
</SettingsForm>
