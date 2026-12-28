<script lang="ts">
	import { resolve } from "$app/paths";
	import { KeyRound, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import CommandStrip from "#lib/components/command-strip.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import ApiKeysTable from "#lib/components/settings/api-keys-table.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set(`${data.account.name} · API keys`));
</script>

<SettingsHeading title="API keys">
	{#snippet description()}
		Send one as <code>x-api-key</code>, or run
		<code>homerun gate session</code> with it in CI.
	{/snippet}
	{#snippet action()}
		<Button
			href={resolve("/(protected)/service-accounts/[accountId]/keys/new", {
				accountId: data.account.id,
			})}
		>
			<Plus class="size-4" />
			New API key
		</Button>
	{/snippet}
</SettingsHeading>
{#if data.keys.length === 0}
	<EmptyState
		icon={KeyRound}
		subtitle="Create one and keep it as a secret in your CI."
		title="No API keys yet"
	/>
{:else}
	<ApiKeysTable keys={data.keys} />
{/if}
<div class="flex flex-col gap-2">
	<CommandStrip label="Account id" value={data.account.id} />
	<p class="text-text-subtle text-xs">
		To let it through a login wall, tick it in the wall's allowed users, or put
		this id in <code class="wrap-anywhere">preview_auth_allowed_user_ids</code>.
	</p>
</div>
