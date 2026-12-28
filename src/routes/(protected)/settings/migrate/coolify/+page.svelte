<script lang="ts">
	import MigrateSource from "#lib/components/settings/migrate-source.svelte";

	const { form } = $props();
</script>

<MigrateSource
	{form}
	label="Coolify"
	tokenHelp="Coolify → Keys & Tokens → API tokens, with read and read:sensitive (without it, env values and database passwords come back hidden). Never stored."
	urlPlaceholder="https://coolify.example.com"
/>
