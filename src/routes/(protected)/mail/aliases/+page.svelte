<script lang="ts">
	import { resolve } from "$app/paths";
	import { Forward, Pencil } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import EmptyState from "#lib/components/empty-state.svelte";
	import MailToggle from "#lib/components/mail/toggle.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";

	const { data } = $props();
</script>

{#if data.aliases.length === 0}
	<EmptyState
		icon={Forward}
		subtitle={data.mailStatus.domainCount === 0
			? "Add a domain first, aliases live under one."
			: "Forward an address somewhere else, or catch everything sent to a domain."}
		title="No aliases yet"
	/>
{:else}
	<TableFrame label="Aliases">
		<thead>
			<tr>
				<th class="w-[34%]" scope="col">Address</th>
				<th class="w-[44%]" scope="col">Forwards to</th>
				<th class="w-[12%]" scope="col">On</th>
				<th class="w-[10%]" scope="col"><span class="sr-only">Actions</span></th
				>
			</tr>
		</thead>
		<tbody>
			{#each data.aliases as alias (alias.id)}
				{const href = $derived(
					resolve("/(protected)/mail/aliases/[aliasId]", {
						aliasId: alias.id,
					}),
				)}
				{const name = $derived(
					alias.localPart ? alias.address : `Anything @${alias.domain}`,
				)}
				<tr data-row>
					<th scope="row"><TableName {href} {name} /></th>
					<td class="wrap-anywhere">{alias.destinations.join(", ")}</td>
					<td>
						<MailToggle
							enabled={alias.enabled}
							field="aliasId"
							id={alias.id}
							{name}
						/>
					</td>
					<td>
						<RowMenu label="Actions for {name}">
							<DropdownMenu.Item>
								{#snippet child({ props })}
									<a {...props} {href}><Pencil class="size-4" />Edit</a>
								{/snippet}
							</DropdownMenu.Item>
						</RowMenu>
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}
