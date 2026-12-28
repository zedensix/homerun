<script lang="ts">
	import { resolve } from "$app/paths";
	import { Plug, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import EmptyState from "#lib/components/empty-state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";

	const { data } = $props();
</script>

{#if data.stores.length === 0}
	<EmptyState
		icon={Plug}
		subtitle="AWS S3, Cloudflare R2, Hetzner, MinIO, or anything else that speaks S3."
		title="No stores yet"
	>
		<Button href={resolve("object-storage/stores/new")}
			><Plus class="size-4" />Connect a store</Button
		>
	</EmptyState>
{:else}
	<TableFrame label="Stores">
		<thead>
			<tr>
				<th class="w-[36%]" scope="col">Store</th>
				<th class="w-[44%]" scope="col">Address</th>
				<th class="w-[20%]" scope="col">Region</th>
			</tr>
		</thead>
		<tbody>
			{#each data.stores as store (store.id)}
				<tr data-row>
					<th scope="row">
						<TableName
							href={store.kind === "garage"
								? resolve("object-storage/built-in")
								: resolve("/(protected)/object-storage/stores/[storeId]", {
										storeId: store.id,
									})}
							name={store.name}
						/>
					</th>
					<td class="font-mono text-xs wrap-anywhere">
						{store.kind === "garage" ? "On this server" : store.endpoint}
					</td>
					<td>{store.region}</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}
