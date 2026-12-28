<script lang="ts">
	import { resolve } from "$app/paths";
	import { Globe } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import Alert from "#lib/components/alert.svelte";
	import RecordsTable from "#lib/components/dns/records-table.svelte";
	import DnsShell from "#lib/components/dns/shell.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";

	const { data } = $props();
</script>

<DnsShell current={data.domain} domains={data.domains}>
	{#if data.records === null}
		<EmptyState
			icon={Globe}
			subtitle="Pick the provider it lives at, and Homerun handles its records. Until then you add them yourself."
			title="{data.domain.name} isn't linked to a provider"
		>
			<Button
				href={resolve("/(protected)/dns/domains/[domainId]/settings", {
					domainId: data.domain.id,
				})}
				variant="outline">Pick a provider</Button
			>
		</EmptyState>
	{:else}
		{#await data.records}
			<div class="flex flex-col gap-2">
				{#each { length: 6 }, i (i)}
					<Skeleton class="h-12 w-full" />
				{/each}
			</div>
		{:then result}
			{#if result.error}
				<Alert title="The records couldn't be listed.">{result.error}</Alert>
			{:else if result.records.length === 0}
				<EmptyState
					icon={Globe}
					subtitle="Deploy a service under this domain, or add a record yourself."
					title="No records yet"
				/>
			{:else}
				<RecordsTable domain={data.domain} records={result.records} />
			{/if}
		{/await}
	{/if}
</DnsShell>
