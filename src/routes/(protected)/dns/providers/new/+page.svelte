<script lang="ts">
	import ConnectionForm from "#lib/components/dns/connection-form.svelte";
	import PageHeader from "#lib/components/page/header.svelte";

	const { data } = $props();
</script>

<div class="page">
	<PageHeader
		description="Homerun changes your DNS records through it. Its keys are stored encrypted."
		title="Connect a provider"
	/>
	<ConnectionForm connection={null} providers={data.providers} />
</div>
