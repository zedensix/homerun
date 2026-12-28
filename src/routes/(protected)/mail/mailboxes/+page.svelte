<script lang="ts">
	import { resolve } from "$app/paths";
	import { AtSign, Inbox, Settings } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import EmptyState from "#lib/components/empty-state.svelte";
	import MailToggle from "#lib/components/mail/toggle.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { formatBytes } from "#lib/ui/formatting.js";

	const { data } = $props();

	const MB = 1024 * 1024;

	type Mailbox = (typeof data.mailboxes)[number];

	/** What a mailbox holds and may hold, in one line. */
	function spaceOf(box: Mailbox): string {
		if (box.kind === "noreply") {
			return "Send only";
		}
		const limitMb = box.usage?.limitMb ?? box.quotaMb;
		const limit = limitMb ? formatBytes(limitMb * MB) : null;
		if (!box.usage) {
			return limit ? `Up to ${limit}` : "No limit";
		}
		const used = formatBytes(box.usage.usedMb * MB);
		return limit ? `${used} of ${limit}` : used;
	}
</script>

{#if data.mailboxes.length === 0}
	<EmptyState
		icon={AtSign}
		subtitle={data.mailStatus.domainCount === 0
			? "Add a domain first, mailboxes live under one."
			: "Add an address to start receiving mail."}
		title="No mailboxes yet"
	/>
{:else}
	<TableFrame label="Mailboxes">
		<thead>
			<tr>
				<th class="w-[48%]" scope="col">Address</th>
				<th class="w-[30%]" scope="col">Space used</th>
				<th class="w-[12%]" scope="col">On</th>
				<th class="w-[10%]" scope="col"><span class="sr-only">Actions</span></th
				>
			</tr>
		</thead>
		<tbody>
			{#each data.mailboxes as box (box.id)}
				{const params = $derived({ mailboxId: box.id })}
				{const href = $derived(
					resolve("/(protected)/mail/mailboxes/[mailboxId]", params),
				)}
				<tr data-row>
					<th scope="row">
						<TableName
							detail={box.displayName ?? undefined}
							{href}
							name={box.address}
						/>
					</th>
					<td>{spaceOf(box)}</td>
					<td>
						<MailToggle
							enabled={box.enabled}
							field="mailboxId"
							id={box.id}
							name={box.address}
						/>
					</td>
					<td>
						<RowMenu label="Actions for {box.address}">
							<DropdownMenu.Item>
								{#snippet child({ props })}
									<a {...props} {href}><Inbox class="size-4" />Open</a>
								{/snippet}
							</DropdownMenu.Item>
							<DropdownMenu.Item>
								{#snippet child({ props })}
									<a
										{...props}
										href={resolve(
											"/(protected)/mail/mailboxes/[mailboxId]/settings",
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
