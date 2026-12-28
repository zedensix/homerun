<script lang="ts">
	import { page } from "$app/state";

	import RegistryShell from "#lib/components/registry/shell.svelte";

	const { children } = $props();

	const onImage = $derived(
		page.route.id === "/(protected)/registry/images/[...repository]",
	);
</script>

{#if onImage}
	{@render children()}
{:else}
	<RegistryShell active="docker">{@render children()}</RegistryShell>
{/if}
