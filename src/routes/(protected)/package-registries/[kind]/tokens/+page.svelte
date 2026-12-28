<script lang="ts">
	import { resolve } from "$app/paths";

	import RegistryTokensTable from "#lib/components/registry/tokens-table.svelte";

	const { data } = $props();
</script>

<RegistryTokensTable
	emptyHint="Create one to install from or publish to this registry."
	newHref={resolve("/(protected)/package-registries/[kind]/tokens/new", {
		kind: data.kind,
	})}
	revokeHint="Anything using this token stops being able to install or publish straight away."
	tokens={data.tokens}
/>
