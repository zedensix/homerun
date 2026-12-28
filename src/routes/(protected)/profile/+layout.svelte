<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Button } from "@zedensix/ui/button";

	import { handleSignOut } from "#lib/auth/account-actions.js";
	import MobileAccountPanel from "#lib/components/mobile/account-panel.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import { currentHref } from "#lib/ui/mode.js";

	const { children, data } = $props();

	const tabs = [
		{ href: resolve("profile"), id: "account", label: "Account" },
		{ href: resolve("profile/security"), id: "security", label: "Security" },
		{ href: resolve("profile/sessions"), id: "sessions", label: "Sessions" },
		{ href: resolve("profile/api-keys"), id: "api-keys", label: "API keys" },
		{ href: resolve("profile/clients"), id: "clients", label: "Apps" },
		{ href: resolve("profile/mail"), id: "mail", label: "Mailboxes" },
		{
			href: resolve("profile/appearance"),
			id: "appearance",
			label: "Appearance",
		},
	];

	const current = $derived(
		currentHref(
			page.url.pathname,
			tabs.map((tab) => tab.href),
		),
	);
	const atHub = $derived(page.route.id === "/(protected)/profile");
	const onOwnPage = $derived(/\/api-keys\/.+/.test(page.route.id ?? ""));
</script>

{#if onOwnPage}
	{@render children()}
{:else}
	<div class="page">
		<PageHeader description="Only for you." title="Profile" />

		<TabNav active={tabs.find((tab) => tab.href === current)?.id ?? ""} {tabs}>
			{@render children()}
		</TabNav>

		{#if atHub}
			<MobileAccountPanel theme={data.preferences.theme} uiMode={data.uiMode} />
			<Button class="md:hidden" onclick={handleSignOut} variant="outline"
				>Sign out</Button
			>
		{/if}
	</div>
{/if}
