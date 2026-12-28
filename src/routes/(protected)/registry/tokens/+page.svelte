<script lang="ts">
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import RegistryTokensTable from "#lib/components/registry/tokens-table.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Registries, tokens"));
</script>

{#if !data.status.authEnabled}
	<Alert
		title="Sign-in is off, so these tokens aren't in effect."
		variant="warning"
	>
		Anyone who can reach the registry can pull from it and push to it. Turn on
		"Require a token" under Settings to make tokens the only way in.
	</Alert>
{/if}

<RegistryTokensTable
	emptyHint="Create one to push to or pull from this registry."
	newHref={resolve("registry/tokens/new")}
	revokeHint="Anything signed in with this token stops being able to pull or push straight away."
	tokens={data.tokens}
/>
