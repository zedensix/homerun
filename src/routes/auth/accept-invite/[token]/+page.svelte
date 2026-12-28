<script lang="ts">
	import { resolve } from "$app/paths";
	import { ArrowRight, KeyRound, Mail } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { Spinner } from "@zedensix/ui/spinner";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import AuthShell from "#lib/components/auth-shell.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import PasswordField from "#lib/components/password/field.svelte";
	import PasswordStrength from "#lib/components/password/strength.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("Accept Invite"));

	let name = $state("");
	let password = $state("");
	let confirm = $state("");
	let submitting = $state(false);
	let withCodes = $state(false);
</script>

{#if data.invalid}
	<AuthShell
		heading="Invite not found"
		subheading="This invite link is invalid, expired, or has already been used. Ask whoever invited you for a new one."
	>
		<Button href={resolve("auth/sign-in")}>Back to sign in</Button>
	</AuthShell>
{:else}
	<AuthShell
		heading="Set up your account"
		subheading={data.codesAvailable
			? "Pick a password, or sign in with codes we email you."
			: "Pick a password and you're in."}
	>
		<p class="text-text-muted mb-6">
			<span class="text-text font-semibold wrap-anywhere">{data.email}</span>,
			as {data.role}
		</p>

		{#if form?.error}
			<Alert class="mb-6">{form.error}</Alert>
		{/if}

		{#if data.codesAvailable}
			<div class="mb-6 grid grid-cols-2 gap-2" role="radiogroup">
				<Button
					aria-checked={!withCodes}
					disabled={submitting}
					onclick={() => {
						withCodes = false;
					}}
					role="radio"
					variant={withCodes ? "outline" : "default"}
				>
					<KeyRound class="size-4" />
					Set a password
				</Button>
				<Button
					aria-checked={withCodes}
					disabled={submitting}
					onclick={() => {
						withCodes = true;
					}}
					role="radio"
					variant={withCodes ? "default" : "outline"}
				>
					<Mail class="size-4" />
					Emailed codes
				</Button>
			</div>
		{/if}

		<form
			action={withCodes ? "?/acceptWithCodes" : "?/accept"}
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't create your account.",
					loading: "Creating your account",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: withCodes
						? "Account created. We'll email you a code each time you sign in."
						: "Account created. Sign in to continue.",
				}),
			)}
		>
			<Field for="name" label="Full name">
				<Input
					autocomplete="name"
					class="h-10"
					disabled={submitting}
					id="name"
					name="name"
					placeholder="Jane Smith"
					required
					type="text"
					bind:value={name}
				/>
			</Field>

			{#if withCodes}
				<p class="text-text-muted">
					No password to remember: each time you sign in, enter your email and
					we'll send a one-time code to {data.email}.
				</p>
			{:else}
				<div>
					<PasswordField
						autocomplete="new-password"
						disabled={submitting}
						id="password"
						label="Password"
						name="password"
						placeholder="Min. 12 characters"
						required
						bind:value={password}
					/>
					<PasswordStrength {password} />
				</div>

				<div>
					<PasswordField
						autocomplete="new-password"
						disabled={submitting}
						id="confirm"
						label="Confirm password"
						name="confirm"
						placeholder="Repeat your password"
						required
						bind:value={confirm}
					/>
					{#if confirm && confirm !== password}
						<p class="mt-1.5 text-xs text-bad">Passwords don't match.</p>
					{/if}
				</div>
			{/if}

			<Button
				class="h-10 w-full"
				disabled={submitting ||
					!name ||
					(!withCodes && (password.length < 12 || password !== confirm))}
				type="submit"
			>
				{#if submitting}
					<Spinner />
					Creating account…
				{:else}
					Create account
					<ArrowRight class="size-4 opacity-70" />
				{/if}
			</Button>
		</form>
	</AuthShell>
{/if}
