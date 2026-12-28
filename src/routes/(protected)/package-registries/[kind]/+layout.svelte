<script lang="ts">
	import RegistryShell from "#lib/components/registry/shell.svelte";
	import { PACKAGE_REGISTRY_INFO } from "#lib/registry/package-registries.js";
	import { title } from "#lib/store/title.js";

	const { children, data } = $props();

	$effect(() => {
		title.set(`Registries, ${PACKAGE_REGISTRY_INFO[data.kind].label}`);
	});
</script>

<RegistryShell active={data.kind}>{@render children()}</RegistryShell>
