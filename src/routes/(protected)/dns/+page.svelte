<script lang="ts">
	import { resolve } from "$app/paths";
	import { Globe } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import DnsShell from "#lib/components/dns/shell.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";

	const { data } = $props();
</script>

<DnsShell current={null} domains={[]}>
	<EmptyState
		icon={Globe}
		subtitle={data.hasProvider
			? "Add a domain to manage its records from here."
			: "Connect the provider your domain lives at, then add the domain."}
		title="No domains yet"
	>
		{#if !data.hasProvider}
			<Button href={resolve("dns/providers/new")} variant="outline"
				>Connect a provider</Button
			>
		{/if}
	</EmptyState>
</DnsShell>
