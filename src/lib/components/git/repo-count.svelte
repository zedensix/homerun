<script lang="ts">
	import { listProviderRepos } from "#lib/remote/git-repos.remote.js";

	const { providerId }: { providerId: string } = $props();

	const PAGE_SIZES = [50, 100];

	const repos = $derived(listProviderRepos(providerId));
	const count = $derived(repos.current?.length);
</script>

{#if count !== undefined}
	{count}{PAGE_SIZES.includes(count) ? "+" : ""}
{:else if repos.error}
	<span title={repos.error.message}>Couldn't list them</span>
{/if}
