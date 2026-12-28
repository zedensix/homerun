<script lang="ts">
	import { resolve } from "$app/paths";
	import { ExternalLink } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import PageSection from "#lib/components/page/section.svelte";
	import type { MailStatus } from "#lib/services/mail.service.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		clients: { id: string; name: string; url: string }[];
		error?: string;
		status: MailStatus;
	}

	const { clients, error, status }: Props = $props();

	let deploying = $state(false);
</script>

<PageSection
	description="Read mail in the browser with Roundcube, deployed as a service of yours."
	title="Webmail"
>
	{#snippet action()}
		<form
			action="?/deployWebmail"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't deploy Roundcube.",
					loading: "Creating the Roundcube service",
					onSettled: () => {
						deploying = false;
					},
					onStart: () => {
						deploying = true;
					},
					success: "Roundcube is deploying.",
				}),
			)}
		>
			<Button
				disabled={deploying || !status.hostname}
				type="submit"
				variant="outline">Deploy Roundcube</Button
			>
		</form>
	{/snippet}
	{#if error}<p class="text-bad">{error}</p>{/if}
	{#if clients.length > 0}
		<ul class="border-border divide-border divide-y border-y">
			{#each clients as client (client.id)}
				<li class="flex flex-wrap items-center justify-between gap-3 py-2">
					<a
						class="text-text font-semibold hover:underline"
						href={resolve("/(protected)/services/[serviceId]", {
							serviceId: client.id,
						})}>{client.name}</a
					>
					<Button
						href={client.url}
						rel="noopener noreferrer"
						target="_blank"
						variant="ghost"><ExternalLink class="size-4" />Open</Button
					>
				</li>
			{/each}
		</ul>
	{/if}
</PageSection>
