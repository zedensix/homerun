<script lang="ts">
	import { resolve } from "$app/paths";
	import { ArrowRight } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import { authClient } from "#lib/auth/client.js";
	import AuthShell from "#lib/components/auth-shell.svelte";
	import { title } from "#lib/store/title.js";
	import { toastError } from "#lib/ui/toast.js";

	import TwoFactorForm from "../sign-in/two-factor-form.svelte";

	const { data } = $props();

	let loading = $state(false);
	let twoFactorStep = $state(false);

	onMount(() => title.set("Sign In"));

	function finish() {
		window.location.assign(data.redirectTo ?? resolve(""));
		return Promise.resolve();
	}

	async function verifyCallback(): Promise<"signed-in" | "two-factor"> {
		loading = true;
		try {
			const { data: result, error } = await authClient.magicLink.verify({
				query: { token: data.token },
			});
			if (error) {
				throw new Error(
					error.message ?? "This sign-in link is invalid or has expired.",
				);
			}
			if (result && "twoFactorRedirect" in result && result.twoFactorRedirect) {
				loading = false;
				twoFactorStep = true;
				return "two-factor";
			}
			await finish();
			return "signed-in";
		} catch (err) {
			loading = false;
			throw err;
		}
	}

	function handleVerify() {
		return toast.promise(verifyCallback(), {
			error: (err) => toastError(err, "Couldn't sign you in."),
			loading: "Signing in",
			success: (outcome: "signed-in" | "two-factor") =>
				outcome === "two-factor"
					? "Enter your verification code to finish signing in."
					: `Signed in, taking you to ${data.appName ?? "Homerun"}`,
		});
	}
</script>

{#if !data.email}
	<AuthShell
		heading="This link no longer works"
		subheading="Sign-in links work once and expire after 10 minutes. Ask for a new one from the sign-in page."
	>
		<Button href={resolve("auth/sign-in")}>Back to sign in</Button>
	</AuthShell>
{:else}
	<AuthShell
		heading={data.appName ? `Sign in to ${data.appName}` : "Finish signing in"}
		subheading="You opened a sign-in link sent to {data.email}."
	>
		{#if twoFactorStep}
			<TwoFactorForm
				onBack={() => {
					window.location.assign(resolve("auth/sign-in"));
				}}
				onVerified={finish}
				bind:loading
			/>
		{:else}
			<Button class="h-10 w-full" disabled={loading} onclick={handleVerify}>
				{#if loading}
					<Spinner />
					Signing in…
				{:else}
					Sign in as {data.email}
					<ArrowRight class="size-4 opacity-70" />
				{/if}
			</Button>
		{/if}
	</AuthShell>
{/if}
