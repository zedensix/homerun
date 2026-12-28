<script lang="ts">
	import ConnectionForm from "#lib/components/dns/connection-form.svelte";
	import PageHeader from "#lib/components/page/header.svelte";

	const { data } = $props();
</script>

<div class="page">
	<PageHeader
		description={data.connection.providerName}
		title={data.connection.name}
	/>
	<ConnectionForm connection={data.connection} providers={data.providers} />
</div>
