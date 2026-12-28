<script lang="ts">
	import { resolve } from "$app/paths";
	import { KeyRound, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import ApiKeysTable from "#lib/components/settings/api-keys-table.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("API keys"));
</script>

<SettingsHeading title="API keys">
	{#snippet description()}
		For the CLI and your scripts, sent as <code>x-api-key</code>.
	{/snippet}
	{#snippet action()}
		<Button href={resolve("/(protected)/profile/api-keys/new")}>
			<Plus class="size-4" />
			New API key
		</Button>
	{/snippet}
</SettingsHeading>
{#if data.apiKeys.length === 0}
	<EmptyState
		icon={KeyRound}
		subtitle="Create one to sign the CLI or a script in."
		title="No API keys yet"
	/>
{:else}
	<ApiKeysTable
		editHref={(keyId) =>
			resolve("/(protected)/profile/api-keys/[keyId]", { keyId })}
		keys={data.apiKeys}
	/>
{/if}
