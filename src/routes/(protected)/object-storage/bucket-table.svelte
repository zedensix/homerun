<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { FolderOpen, Globe, Lock, Settings } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { getBucketUsages } from "#lib/remote/object-storage.remote.js";
	import type { BucketRow } from "#lib/services/object-storage.service.js";
	import { formatBytes } from "#lib/ui/formatting.js";

	const { rows }: { rows: BucketRow[] } = $props();

	const usages = $derived(
		getBucketUsages(
			rows.map((row) => ({ bucket: row.name, storeId: row.storeId })),
		),
	);

	const shown = $derived.by(() => {
		const q = (page.url.searchParams.get("q") ?? "").trim().toLowerCase();
		const onlyPublic = page.url.searchParams.get("access") === "public";
		return rows.filter(
			(row) =>
				(!onlyPublic || row.public) &&
				[row.name, row.storeName].some((text) =>
					text.toLowerCase().includes(q),
				),
		);
	});

	/** What a bucket holds, undefined while it's still being counted. */
	function usageOf(row: BucketRow) {
		return usages.current?.find(
			(usage) => usage.storeId === row.storeId && usage.bucket === row.name,
		);
	}
</script>

<div class="flex flex-col gap-5">
	<EntityToolbar
		placeholder="Filter buckets"
		quick={{
			key: "access",
			label: "Filter buckets",
			options: [
				{ count: rows.length, label: "All", value: "" },
				{
					count: rows.filter((row) => row.public).length,
					label: "Public",
					value: "public",
				},
			],
		}}
	/>

	{#if shown.length === 0}
		<p class="text-text-muted py-6">
			Nothing matches. Try another word or show all.
		</p>
	{:else}
		<TableFrame label="Buckets">
			<thead>
				<tr>
					<th class="w-[32%]" scope="col">Bucket</th>
					<th class="w-[22%]" scope="col">Store</th>
					<th class="w-[18%]" scope="col">Who can read</th>
					<th class="w-[12%]" scope="col">Files</th>
					<th class="w-[10%]" scope="col">Size</th>
					<th class="w-[6%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each shown as row (`${row.storeId}/${row.name}`)}
					{const usage = $derived(usageOf(row))}
					{const params = $derived({
						bucket: row.name,
						storeId: row.storeId,
					})}
					<tr data-row>
						<th scope="row">
							<TableName
								href={resolve(
									"/(protected)/object-storage/[storeId]/buckets/[bucket]",
									params,
								)}
								name={row.name}
							/>
						</th>
						<td>{row.storeName}</td>
						<td>
							<span class="inline-flex items-center gap-2">
								{#if row.public}
									<Globe class="size-3.5" />Anyone
								{:else}
									<Lock class="size-3.5" />Private
								{/if}
							</span>
						</td>
						{#if !usage}
							<td class="text-text-subtle" colspan="2">Counting</td>
						{:else if usage.objects === null || usage.bytes === null}
							<td
								class="text-text-subtle"
								colspan="2"
								title={usage.error ?? undefined}>Unknown</td
							>
						{:else}
							<td>
								{usage.objects.toLocaleString("en-US")}{usage.capped ? "+" : ""}
							</td>
							<td class="whitespace-nowrap">
								{formatBytes(usage.bytes)}{usage.capped ? "+" : ""}
							</td>
						{/if}
						<td>
							<RowMenu label="Actions for {row.name}">
								<DropdownMenu.Item>
									{#snippet child({ props })}
										<a
											{...props}
											href={resolve(
												"/(protected)/object-storage/[storeId]/buckets/[bucket]/files",
												params,
											)}><FolderOpen class="size-4" />Browse files</a
										>
									{/snippet}
								</DropdownMenu.Item>
								<DropdownMenu.Item>
									{#snippet child({ props })}
										<a
											{...props}
											href={resolve(
												"/(protected)/object-storage/[storeId]/buckets/[bucket]",
												params,
											)}><Settings class="size-4" />Settings</a
										>
									{/snippet}
								</DropdownMenu.Item>
							</RowMenu>
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</div>
