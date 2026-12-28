<script lang="ts">
	import { resolve } from "$app/paths";
	import { Fingerprint, KeyRound, Link, Mail } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Switch } from "@zedensix/ui/switch";
	import { tick } from "svelte";

	import { providerBrand } from "#lib/components/settings/provider-brand.js";
	import State from "#lib/components/status/state.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast, saveToast } from "#lib/ui/toast.js";

	import MethodRow from "./method-row.svelte";

	interface Provider {
		discoveryUrl: string;
		enabled: boolean;
		label: string;
		name: string;
	}

	interface Props {
		emailSignIn: { emailOtp: boolean; magicLink: boolean };
		providers: Provider[];
		smtpEnabled: boolean;
	}

	const { emailSignIn, providers, smtpEnabled }: Props = $props();

	const GOOGLE = "google";

	const hasGoogle = $derived(
		providers.some(
			(provider) =>
				provider.name === GOOGLE ||
				hostOf(provider.discoveryUrl) === "accounts.google.com",
		),
	);

	let emailOtp = $derived(emailSignIn.emailOtp);
	let magicLink = $derived(emailSignIn.magicLink);
	let emailForm = $state<HTMLFormElement>();

	let toggled = $state({ enabled: false, name: "" });
	let toggling = $state(false);
	let providerForm = $state<HTMLFormElement>();

	/** The host a provider signs people in on, or its discovery URL when that isn't one. */
	function hostOf(url: string): string {
		return URL.parse(url)?.host ?? url;
	}

	/** Saves both emailed methods once the hidden fields have the new values. */
	async function saveEmail() {
		await tick();
		emailForm?.requestSubmit();
	}

	/** Turns a provider on or off. */
	async function toggleProvider(name: string, enabled: boolean) {
		toggled = { enabled, name };
		await tick();
		providerForm?.requestSubmit();
	}
</script>

<form
	action="?/emailSignIn"
	bind:this={emailForm}
	class="hidden"
	method="POST"
	{@attach enhanced(saveToast("Emailed sign-in"))}
>
	<input name="emailOtp" type="hidden" value={emailOtp ? "on" : ""} />
	<input name="magicLink" type="hidden" value={magicLink ? "on" : ""} />
</form>
<form
	action="?/setProviderEnabled"
	bind:this={providerForm}
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't change that provider.",
			loading: "Saving the provider",
			onSettled: () => {
				toggling = false;
			},
			onStart: () => {
				toggling = true;
			},
			success: "Provider saved.",
		}),
	)}
>
	<input name="name" type="hidden" value={toggled.name} />
	<input name="enabled" type="hidden" value={toggled.enabled} />
</form>

<ul aria-label="Sign-in methods">
	<MethodRow
		glyph={KeyRound}
		hint={smtpEnabled
			? "With an emailed code to reset it"
			: "Can't be reset by email until Homerun can send any"}
		name="Password"
	>
		<State label="Always on" tone="ok" />
	</MethodRow>
	<MethodRow
		glyph={Fingerprint}
		hint="Fingerprint, face or security key"
		name="Passkeys"
	>
		<State label="Always on" tone="ok" />
	</MethodRow>
	<MethodRow
		glyph={Mail}
		hint="6 digits, good for 10 minutes"
		name="Emailed code"
	>
		{#if smtpEnabled}
			<Switch
				aria-label="Emailed code"
				bind:checked={emailOtp}
				onCheckedChange={saveEmail}
			/>
		{:else}
			{@render setUpEmail()}
		{/if}
	</MethodRow>
	<MethodRow
		glyph={Link}
		hint="Signs in once, good for 10 minutes"
		name="Emailed link"
	>
		{#if smtpEnabled}
			<Switch
				aria-label="Emailed link"
				bind:checked={magicLink}
				onCheckedChange={saveEmail}
			/>
		{:else}
			{@render setUpEmail()}
		{/if}
	</MethodRow>
	{#each providers as provider (provider.name)}
		<MethodRow
			brand={providerBrand(provider.name)}
			glyph={KeyRound}
			hint={hostOf(provider.discoveryUrl)}
			href={resolve("/(protected)/authentication/[providerId]", {
				providerId: provider.name,
			})}
			name={provider.label}
		>
			<Switch
				aria-label={provider.label}
				bind:checked={
					() => provider.enabled,
					(enabled) => void toggleProvider(provider.name, enabled)
				}
				disabled={toggling}
			/>
		</MethodRow>
	{/each}
	{#if !hasGoogle}
		<MethodRow brand="google" hint="Not set up" name="Google">
			<Button
				href="{resolve('authentication/new')}?preset={GOOGLE}"
				variant="outline">Set up</Button
			>
		</MethodRow>
	{/if}
</ul>

{#snippet setUpEmail()}
	<Button href={resolve("settings/email")} variant="outline"
		>Set up email</Button
	>
{/snippet}
