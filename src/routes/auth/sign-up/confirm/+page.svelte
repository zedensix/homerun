<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import {
		ArrowRight,
		CircleCheckIcon,
		FlaskConical,
		RefreshCw,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import { authClient } from "#lib/auth/client.js";
	import Alert from "#lib/components/alert.svelte";
	import AuthShell from "#lib/components/auth-shell.svelte";
	import { title } from "#lib/store/title.js";
	import { toastError } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("Confirm your email"));

	let resending = $state(false);
	let resent = $state(false);
	let checking = $state(false);

	const STEPS = [
		"Open the email from Homerun",
		'Click the "Confirm email" button',
		"You'll be signed in automatically",
	];

	// ── Resend verification email ──────────────────────────────────────
	async function resendEmailCallback() {
		resending = true;
		resent = false;
		try {
			await authClient.sendVerificationEmail({
				callbackURL: resolve(""),
				email: data.email,
			});
			resent = true;
		} finally {
			resending = false;
		}
	}

	function resendEmail() {
		return toast.promise(resendEmailCallback(), {
			error: (error) =>
				toastError(error, "Could not resend the email. Please try again."),
			loading: "Sending the verification email",
			success: "Verification email sent! Check your inbox.",
		});
	}

	// ── Poll / manual check ────────────────────────────────────────────
	async function checkVerificationCallback() {
		checking = true;
		try {
			// Re-fetch the session; if email is now verified the server
			// will redirect away from this page on the next full load.
			const session = await authClient.getSession();
			if (!session.data?.user?.emailVerified) {
				throw new Error(
					"Not verified yet : check your inbox and click the link.",
				);
			}
			goto(resolve(""));
		} finally {
			checking = false;
		}
	}

	function checkVerification() {
		return toast.promise(checkVerificationCallback(), {
			error: (error) =>
				toastError(error, "Could not check verification status."),
			loading: "Checking verification status",
			success: "Email verified! Taking you to your dashboard…",
		});
	}

	// ── Dev bypass ─────────────────────────────────────────────────────
	function devBypass() {
		goto(resolve(""));
	}
</script>

<AuthShell
	heading="Check your inbox"
	subheading="We sent a confirmation link to {data.email}."
>
	<ol class="flex flex-col gap-2.5">
		{#each STEPS as step, i (step)}
			<li class="text-text-muted flex items-start gap-3">
				<span class="text-text w-4 shrink-0 font-bold tabular-nums"
					>{i + 1}</span
				>
				{step}
			</li>
		{/each}
	</ol>

	<Button
		class="mt-6 h-10 w-full"
		disabled={checking}
		onclick={checkVerification}
	>
		{#if checking}
			<Spinner />
			Checking…
		{:else}
			<CircleCheckIcon class="size-4" />
			I've confirmed my email
			<ArrowRight class="size-4 opacity-70" />
		{/if}
	</Button>

	<div class="mt-3 text-center">
		{#if resent}
			<p class="flex items-center justify-center gap-1.5 text-ok">
				<CircleCheckIcon class="size-4" />
				Email sent! Check your spam folder if you don't see it.
			</p>
		{:else}
			<Button
				class="text-text-muted hover:text-text"
				disabled={resending}
				onclick={resendEmail}
				variant="link"
			>
				{#if resending}
					<Spinner />
					Sending…
				{:else}
					<RefreshCw class="size-3.5" />
					Resend confirmation email
				{/if}
			</Button>
		{/if}
	</div>

	{#snippet below()}
		{#if data.isDev}
			<Alert title="Development mode" variant="warning">
				<p>SMTP isn't set up, so no email was sent.</p>
				<Button
					class="mt-3"
					onclick={devBypass}
					type="button"
					variant="outline"
				>
					<FlaskConical class="size-4" />
					Skip verification
				</Button>
			</Alert>
		{/if}
	{/snippet}

	{#snippet footer()}
		Wrong email?
		<a class="text-accent hover:underline" href={resolve("auth/sign-up")}
			>Create a new account</a
		>
		or
		<a class="text-accent hover:underline" href={resolve("auth/sign-in")}
			>sign in to a different one</a
		>.
	{/snippet}
</AuthShell>
