<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Pencil, Trash2 } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import DeleteDialog from "#lib/components/data/delete-dialog.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { shortRecordName } from "#lib/dns/record-name.js";
	import { DNS_RECORD_TYPES } from "#lib/services/dns-providers/types.js";

	interface DnsRow {
		content: string;
		id: string;
		name: string;
		owner: string;
		priority: number | null;
		ttl: number | null;
		type: string;
	}

	interface Props {
		domain: { id: string; name: string };
		records: DnsRow[];
	}

	const { domain, records }: Props = $props();

	const PER_PAGE = 12;

	let deleteDialog = $state<ReturnType<typeof DeleteDialog>>();

	const matching = $derived.by(() => {
		const q = (page.url.searchParams.get("q") ?? "").trim().toLowerCase();
		return records.filter((record) =>
			`${record.name} ${record.type} ${record.content} ${record.owner}`
				.toLowerCase()
				.includes(q),
		);
	});
	const current = $derived(
		Math.min(
			Math.max(1, Number(page.url.searchParams.get("page")) || 1),
			Math.max(1, Math.ceil(matching.length / PER_PAGE)),
		),
	);
	const shown = $derived(
		matching.slice((current - 1) * PER_PAGE, current * PER_PAGE),
	);

	/** Whether Homerun can edit a record of this type. */
	function editable(type: string): boolean {
		return (DNS_RECORD_TYPES as readonly string[]).includes(type);
	}
</script>

<div class="flex flex-col gap-5">
	<EntityToolbar placeholder="Filter records" />

	{#if shown.length === 0}
		<p class="text-text-muted py-6">Nothing matches. Try another word.</p>
	{:else}
		<TableFrame label="Records">
			<thead>
				<tr>
					<th class="w-[28%]" scope="col">Name</th>
					<th class="w-[10%]" scope="col">Type</th>
					<th class="w-[28%]" scope="col">Points to</th>
					<th class="w-[26%]" scope="col">Created for</th>
					<th class="w-[8%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each shown as record (record.id)}
					<tr data-row>
						<th class="text-text font-semibold wrap-anywhere" scope="row">
							{shortRecordName(record.name, domain.name)}
						</th>
						<td>{record.type}</td>
						<td class="font-mono text-xs">
							<span class="block truncate" title={record.content}>
								{record.priority === null
									? ""
									: `${record.priority} `}{record.content}
							</span>
						</td>
						<td>{record.owner}</td>
						<td>
							{#if editable(record.type)}
								<RowMenu label="Actions for {record.type} {record.name}">
									<DropdownMenu.Item>
										{#snippet child({ props })}
											<a
												{...props}
												href="{resolve(
													'/(protected)/dns/domains/[domainId]/record',
													{ domainId: domain.id },
												)}?{new URLSearchParams({ id: record.id })}"
												><Pencil class="size-4" />Edit</a
											>
										{/snippet}
									</DropdownMenu.Item>
									<DropdownMenu.Item
										onSelect={() =>
											deleteDialog?.ask({
												id: record.id,
												name: `${record.type} ${record.name}`,
											})}
										variant="destructive"
									>
										<Trash2 class="size-4" />Delete
									</DropdownMenu.Item>
								</RowMenu>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
		<Pagination
			label="records"
			page={current}
			perPage={PER_PAGE}
			total={matching.length}
		/>
	{/if}
</div>

<DeleteDialog
	bind:this={deleteDialog}
	action="?/deleteRecord"
	description={(name) =>
		`${name} is deleted at the provider right away. Anything relying on it stops working once caches expire.`}
	error="Couldn't delete the record."
	field="recordId"
	loading="Deleting the record"
	success="Record deleted."
	title="Delete this record?"
/>
