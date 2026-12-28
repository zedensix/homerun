<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import { mailDnsHeadline } from "#lib/mail/dns-health.js";
	import { title } from "#lib/store/title.js";

	const { children, data } = $props();

	onMount(() => title.set("Mail"));

	const tabs = [
		{ href: resolve("mail"), id: "domains", label: "Domains" },
		{ href: resolve("mail/mailboxes"), id: "mailboxes", label: "Mailboxes" },
		{ href: resolve("mail/aliases"), id: "aliases", label: "Aliases" },
		{ href: resolve("mail/logs"), id: "logs", label: "Logs" },
		{ href: resolve("mail/server"), id: "server", label: "Server" },
	];

	const tabByRoute: Record<string, string> = {
		"/(protected)/mail": "domains",
		"/(protected)/mail/aliases": "aliases",
		"/(protected)/mail/logs": "logs",
		"/(protected)/mail/mailboxes": "mailboxes",
		"/(protected)/mail/server": "server",
	};

	const active = $derived(tabByRoute[page.route.id ?? ""]);
	const status = $derived(data.mailStatus);
	const down = $derived(
		status.enabled &&
			!status.stoppedReason &&
			status.health !== null &&
			!status.health.running,
	);
	const counts = $derived(
		`${status.domainCount} ${status.domainCount === 1 ? "domain" : "domains"}, ${status.mailboxCount} ${status.mailboxCount === 1 ? "mailbox" : "mailboxes"}.`,
	);
</script>

{#snippet summary()}
	{#if status.domainCount === 0}
		Mailboxes on your own domains, run on this server.
	{:else if !status.enabled}
		The mail server is off. Turn it on under Server.
	{:else if status.stoppedReason}
		{status.stoppedReason}
	{:else}
		{#await data.mailDns}
			{counts}
		{:then healths}
			{healths ? mailDnsHeadline(healths) : counts}
		{/await}
	{/if}
{/snippet}

{#if active}
	<div class="page">
		<PageHeader description={summary} title="Mail">
			{#snippet actions()}
				{#if active === "domains"}
					<Button href={resolve("mail/domains/new")}
						><Plus class="size-4" />Add a domain</Button
					>
				{:else if active === "mailboxes" && status.domainCount > 0}
					<Button href={resolve("mail/mailboxes/new")}
						><Plus class="size-4" />New address</Button
					>
				{:else if active === "aliases" && status.domainCount > 0}
					<Button href={resolve("mail/aliases/new")}
						><Plus class="size-4" />New alias</Button
					>
				{/if}
			{/snippet}
		</PageHeader>

		{#if down && status.health}
			<Alert
				title={status.health.restarting
					? `The mail server keeps restarting (${status.health.restartCount} restarts).`
					: status.health.exists
						? "The mail server stopped."
						: "The mail server isn't there yet, it may still be starting."}
			>
				{#if status.health.exitCode !== null}
					Last exit code {status.health.exitCode}.
				{/if}
				<a class="underline" href={resolve("mail/logs")}>See what it logged</a>
			</Alert>
		{/if}

		<TabNav {active} {tabs}>{@render children()}</TabNav>
	</div>
{:else}
	{@render children()}
{/if}
