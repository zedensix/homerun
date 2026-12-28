<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import { signOut } from "#lib/auth/client.js";
	import BrandLogo from "#lib/components/brand/logo.svelte";
	import BrandMark from "#lib/components/brand/mark.svelte";
	import PoweredBy from "#lib/components/powered-by.svelte";
	import { title } from "#lib/store/title.js";
	import { brandAccentStyle } from "#lib/traefik/error-pages.js";
	import { toastError } from "#lib/ui/toast.js";

	const { data } = $props();

	let loading = $state(false);

	onMount(() => title.set(`Sign in to ${data.appName}`));

	async function switchAccountCallback() {
		loading = true;
		try {
			const { error } = await signOut();
			if (error) {
				throw new Error(error.message ?? "Couldn't sign you out.");
			}
			await refreshAll();
		} catch (err) {
			loading = false;
			throw err;
		}
	}

	function handleSwitchAccount() {
		return toast.promise(switchAccountCallback(), {
			error: (err) => toastError(err, "Couldn't sign you out."),
			loading: "Signing out",
			success: "Signed out.",
		});
	}
</script>

<div
	class="flex min-h-screen flex-col items-center justify-center px-6 py-12"
	style={brandAccentStyle(data.branding)}
>
	<div class="w-full max-w-md">
		{#if data.branding}
			<BrandLogo class="mb-8" branding={data.branding} size="lg" />
		{/if}
		<h1
			class="text-text mb-2 text-[1.75rem] leading-tight font-bold tracking-tight wrap-anywhere"
		>
			{data.appName}
		</h1>
		{#if data.noMethods}
			<p class="text-text-muted">
				This app is gated, but no sign-in method has been enabled for it yet, so
				nobody can be let through. An admin needs to pick one on the service's
				Security tab.
			</p>
		{:else if data.denial}
			<p class="text-text-muted mb-2">{data.denial}</p>
			<p class="text-text-muted mb-6">
				Signed in as {data.signedInAs}
			</p>
			<div class="flex flex-wrap gap-2">
				<Button
					disabled={loading}
					onclick={handleSwitchAccount}
					variant="outline"
				>
					Sign in as someone else
				</Button>
				<Button href={resolve("")} variant="ghost">
					Back to {data.branding?.brandName ?? "Homerun"}
				</Button>
			</div>
		{/if}

		{#if !data.branding}
			<div class="mt-8 flex items-center gap-2 opacity-60">
				<span class="text-text-subtle text-xs">Protected by</span>
				<BrandMark />
			</div>
		{:else if data.branding.poweredBy}
			<PoweredBy class="mt-6" />
		{/if}
	</div>
</div>
