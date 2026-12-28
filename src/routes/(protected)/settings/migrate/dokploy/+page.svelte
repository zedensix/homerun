<script lang="ts">
	import MigrateSource from "#lib/components/settings/migrate-source.svelte";

	const { form } = $props();
</script>

<MigrateSource
	{form}
	label="Dokploy"
	tokenHelp="Dokploy → Settings → Profile → API/CLI. Only read with, and never stored."
	urlPlaceholder="https://dokploy.example.com"
/>
