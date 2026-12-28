<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { KeyRound } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { toast } from "svelte-sonner";

	import { authClient } from "#lib/auth/client.js";
	import Mark from "#lib/components/mark.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { providerBrand } from "#lib/components/settings/provider-brand.js";
	import { toastError } from "#lib/ui/toast.js";

	interface Provider {
		accountId: string | null;
		linked: boolean;
		name: string;
	}
	interface Props {
		hasPassword: boolean;
		providers: Provider[];
	}

	const { hasPassword, providers }: Props = $props();

	let linking = $state("");

	async function connectCallback(provider: string) {
		linking = provider;
		try {
			const { error } = await authClient.linkSocial({
				callbackURL: resolve("profile/security"),
				provider: provider as never,
			});
			if (error) {
				throw new Error(error.message ?? "Couldn't start that connection.");
			}
		} catch (err) {
			linking = "";
			throw err;
		}
	}

	function handleConnect(provider: string) {
		return toast.promise(connectCallback(provider), {
			error: (err) => toastError(err, `Couldn't connect ${provider}.`),
			loading: `Redirecting to ${provider}`,
			success: `Redirecting to ${provider}…`,
		});
	}

	async function disconnectCallback(provider: string, accountId: string) {
		linking = provider;
		try {
			const { error } = await authClient.unlinkAccount({ accountId });
			if (error) {
				throw new Error(error.message ?? "Couldn't disconnect that provider.");
			}
			await refreshAll();
		} finally {
			linking = "";
		}
	}

	function handleDisconnect(provider: string, accountId: string) {
		return toast.promise(disconnectCallback(provider, accountId), {
			error: (err) => toastError(err, `Couldn't disconnect ${provider}.`),
			loading: `Disconnecting ${provider}`,
			success: `${provider} disconnected.`,
		});
	}
</script>

<PageSection
	description="Connecting one is what lets you sign in with it, here and in the protected apps that accept it."
	title="Connected accounts"
>
	<ul class="border-border border-t" aria-label="Connected accounts">
		{#each providers as provider (provider.name)}
			<li class="border-border flex items-center gap-3 border-b py-3">
				<Mark
					brand={providerBrand(provider.name)}
					glyph={KeyRound}
					name={provider.name}
				/>
				<div class="flex min-w-0 flex-1 flex-col">
					<span class="text-text font-semibold">{provider.name}</span>
					<span class="text-text-subtle text-xs"
						>{provider.linked ? "Connected" : "Not connected"}</span
					>
				</div>
				{#if provider.linked}
					<Button
						disabled={linking === provider.name || !hasPassword}
						onclick={() =>
							handleDisconnect(provider.name, provider.accountId ?? "")}
						variant="outline">Disconnect</Button
					>
				{:else}
					<Button
						disabled={linking === provider.name}
						onclick={() => handleConnect(provider.name)}
						variant="outline">Connect</Button
					>
				{/if}
			</li>
		{/each}
	</ul>
	{#if !hasPassword}
		<p class="text-text-subtle text-xs">
			Add a password before disconnecting one, or you'd have no way left to sign
			in.
		</p>
	{/if}
</PageSection>
