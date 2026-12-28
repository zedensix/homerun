<script lang="ts">
	import { resolve } from "$app/paths";
	import { KeyRound, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import BucketAccessKeys from "#lib/components/bucket/access-keys.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import ApiKeysTable from "#lib/components/settings/api-keys-table.svelte";
	import { usesHttpBackend } from "#lib/iac/tools.js";

	const { data, form } = $props();
</script>

<PageSection action={newKey} description={intro} title="API keys">
	{#if data.apiKeys.length === 0}
		<EmptyState
			icon={KeyRound}
			subtitle="Create one for this project."
			title="No API keys yet"
		/>
	{:else}
		<ApiKeysTable
			editHref={(keyId) =>
				resolve("/(protected)/profile/api-keys/[keyId]", { keyId })}
			keys={data.apiKeys}
		/>
	{/if}
</PageSection>

{#if !usesHttpBackend(data.project.tool) && data.store && !data.bucket.problem}
	<BucketAccessKeys
		createdKey={form?.createdKey ?? null}
		endpoint={data.store.endpoint}
		keys={data.bucket.keys}
		region={data.store.region}
	/>
{/if}

{#snippet newKey()}
	<Button
		href={resolve("/(protected)/iac/[projectId]/credentials/new", {
			projectId: data.project.id,
		})}
		variant="outline"
	>
		<Plus class="size-4" />
		New API key
	</Button>
{/snippet}

{#snippet intro()}
	{#if usesHttpBackend(data.project.tool)}
		Every key on your account. The provider reads one as
		<code>HOMERUN_API_KEY</code>, the state backend as
		<code>TF_HTTP_PASSWORD</code>.
	{:else}
		Every key on your account. The provider reads one from the
		<code>homerun:apiKey</code> config.
	{/if}
	Need one with fewer permissions? Make it in
	<a
		class="text-accent font-semibold hover:underline"
		href={resolve("/(protected)/profile/api-keys/new")}>your profile</a
	>.
{/snippet}
