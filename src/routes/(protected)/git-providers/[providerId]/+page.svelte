<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { Link2, RefreshCw, Unlink } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import CommandStrip from "#lib/components/command-strip.svelte";
	import ActionRow from "#lib/components/delivery/action-row.svelte";
	import Fact from "#lib/components/delivery/fact.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { disconnectGitProvider } from "#lib/remote/git-repos.remote.js";
	import { title } from "#lib/store/title.js";
	import { toastError } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set(`${data.provider.name}, Connection`));

	let disconnecting = $state(false);

	async function disconnectCallback() {
		disconnecting = true;
		try {
			await disconnectGitProvider(data.provider.id);
			await refreshAll();
		} finally {
			disconnecting = false;
		}
	}

	function handleDisconnect() {
		return toast.promise(disconnectCallback(), {
			error: (error) => toastError(error, "Couldn't disconnect."),
			loading: "Disconnecting",
			success: "Disconnected.",
		});
	}

	function formatDate(value: Date): string {
		return new Date(value).toLocaleString();
	}
</script>

<PageSection
	action={data.connection ? connected : undefined}
	class="gap-2"
	description="Your own account on this provider. It lists your repositories, clones the private ones and sets up push webhooks."
	title="Your connection"
>
	{#if data.connection}
		<dl>
			<Fact label="Account">{data.connection.username}</Fact>
			<Fact label="Connected">{formatDate(data.connection.connectedAt)}</Fact>
			<Fact label="Last refreshed">{formatDate(data.connection.updatedAt)}</Fact
			>
		</dl>
		<p class="text-text-subtle text-xs">
			Repositories missing or webhooks failing? Reconnect to authorize again, or
			to switch account.
		</p>
	{:else if data.provider.enabled}
		<ActionRow title="You haven't connected an account yet">
			<Button href={data.connectUrl}>
				<Link2 class="size-4" />
				Connect
			</Button>
		</ActionRow>
	{:else}
		<p class="text-text-muted">
			This provider is disabled, so nobody can connect to it until it's enabled
			again.
		</p>
	{/if}
</PageSection>

{#snippet connected()}
	<div class="flex flex-wrap gap-2">
		<Button
			disabled={disconnecting}
			onclick={handleDisconnect}
			type="button"
			variant="outline"
		>
			<Unlink class="size-4" />
			Disconnect
		</Button>
		{#if data.provider.enabled}
			<Button href={data.connectUrl} variant="outline">
				<RefreshCw class="size-4" />
				Reconnect
			</Button>
		{/if}
	</div>
{/snippet}

{#if data.canWrite && data.provider.kind !== "github"}
	<PageSection
		description="Give this to the OAuth app registered on the provider's own site."
		title="Callback URL"
	>
		<CommandStrip label="Callback URL" value={data.callbackUrl} />
	</PageSection>
{/if}
