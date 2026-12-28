<script lang="ts">
	import { resolve } from "$app/paths";
	import { Lock, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("Registries, credentials"));

	interface Row {
		address: string | null;
		href: string;
		id: string;
		name: string;
		username: string | null;
	}
</script>

{#snippet table(label: string, first: string, rows: Row[])}
	<TableFrame {label}>
		<thead>
			<tr>
				<th class="w-[38%]" scope="col">{first}</th>
				<th class="w-[38%]" scope="col">Address</th>
				<th class="w-[24%]" scope="col">Signs in as</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.id)}
				<tr data-row>
					<th scope="row"><TableName href={row.href} name={row.name} /></th>
					<td>
						<span class="text-text font-mono text-[0.8125rem] wrap-anywhere"
							>{row.address}</span
						>
					</td>
					<td class="wrap-anywhere">{row.username}</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/snippet}

<PageSection
	action={addCredentials}
	description="For the build cache, and for private images pulled during a build."
	title="Stored credentials"
>
	{#if data.registries.length === 0}
		<EmptyState
			icon={Lock}
			subtitle="Add one to push build cache to a registry, or to pull from a private one."
			title="No stored credentials"
		/>
	{:else}
		{@render table(
			"Stored credentials",
			"Registry",
			data.registries.map((registry) => ({
				address: registry.registryUrl,
				href: resolve("/(protected)/build-cache-registries/[registryId]", {
					registryId: registry.id,
				}),
				id: registry.id,
				name: registry.name,
				username: registry.username,
			})),
		)}
	{/if}
</PageSection>

<PageSection
	description="Set in the service's own settings, and used only for its own image."
	title="Services with their own credentials"
>
	{#if data.servicesWithOwnCredentials.length === 0}
		<p class="text-text-muted">None. Every service pulls without signing in.</p>
	{:else}
		{@render table(
			"Services with their own credentials",
			"Service",
			data.servicesWithOwnCredentials.map((svc) => ({
				address: svc.registryUrl,
				href: resolve("/(protected)/services/[serviceId]/environments/source", {
					serviceId: svc.id,
				}),
				id: svc.id,
				name: svc.name,
				username: svc.username,
			})),
		)}
	{/if}
</PageSection>

{#snippet addCredentials()}
	<Button
		href={resolve("/(protected)/build-cache-registries/new")}
		variant="outline"
	>
		<Plus class="size-4" />
		Add credentials
	</Button>
{/snippet}
