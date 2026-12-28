<script lang="ts">
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { tick } from "svelte";

	import { roleLabel } from "#lib/auth/permissions.js";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import Mark from "#lib/components/mark.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatDate, timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import EditDialog from "./edit-dialog.svelte";
	import type { EditField, Invite, Person } from "./person";

	interface Props {
		currentUserId: string;
		invites: Invite[];
		users: Person[];
	}

	const { currentUserId, invites, users }: Props = $props();

	let editing = $state<{ field: EditField; person: Person } | null>(null);
	let removing = $state<Person | null>(null);
	let removeOpen = $state(false);
	let removeForm = $state<HTMLFormElement>();
	let cancelling = $state("");
	let cancelForm = $state<HTMLFormElement>();

	async function cancelInvite(id: string) {
		cancelling = id;
		await tick();
		cancelForm?.requestSubmit();
	}
</script>

<form
	action="?/removeUser"
	bind:this={removeForm}
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't remove them.",
			loading: "Removing user",
			success: "User removed.",
		}),
	)}
>
	<input name="userId" type="hidden" value={removing?.id ?? ""} />
</form>
<form
	action="?/cancelInvite"
	bind:this={cancelForm}
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't cancel the invite.",
			loading: "Canceling invite",
			success: "Invite canceled.",
		}),
	)}
>
	<input name="id" type="hidden" value={cancelling} />
</form>

<TableFrame label="People" minWidth="32.5rem">
	<thead>
		<tr>
			<th class="w-[40%]">Person</th>
			<th class="w-[24%]">Role</th>
			<th class="w-[26%]">Last seen</th>
			<th class="w-[10%]"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each users as person (person.id)}
			{const self = $derived(person.id === currentUserId)}
			<tr data-row>
				<th scope="row">
					<TableName detail={person.email} name={person.name}>
						{#snippet mark()}<Mark name={person.name} />{/snippet}
					</TableName>
				</th>
				<td>{roleLabel(person.role)}</td>
				<td>
					{#if self}
						now
					{:else}
						{person.lastSignInAt
							? timeAgo(person.lastSignInAt)
							: "Not signed in yet"}
					{/if}
				</td>
				<td class="text-right">
					{#if self}
						<span class="block text-right text-xs">You</span>
					{:else}
						<RowMenu label="Actions for {person.name}">
							<DropdownMenu.Item
								onclick={() => (editing = { field: "role", person })}
								>Change role</DropdownMenu.Item
							>
							{#if person.role === "custom"}
								<DropdownMenu.Item
									onclick={() => (editing = { field: "permissions", person })}
									>Permissions</DropdownMenu.Item
								>
							{/if}
							<DropdownMenu.Item
								onclick={() => (editing = { field: "email", person })}
								>Change email</DropdownMenu.Item
							>
							<DropdownMenu.Separator />
							<DropdownMenu.Item
								onclick={() => {
									removing = person;
									removeOpen = true;
								}}
								variant="destructive">Remove</DropdownMenu.Item
							>
						</RowMenu>
					{/if}
				</td>
			</tr>
		{/each}
		{#each invites as invite (invite.id)}
			<tr data-row>
				<th scope="row">
					<TableName
						detail="Until {formatDate(invite.expiresAt)}"
						name={invite.email}
					>
						{#snippet mark()}<Mark name={invite.email} />{/snippet}
					</TableName>
				</th>
				<td>{roleLabel(invite.role)}</td>
				<td>Invited, not signed in yet</td>
				<td class="text-right">
					<RowMenu label="Actions for {invite.email}">
						<DropdownMenu.Item
							onclick={() => cancelInvite(invite.id)}
							variant="destructive">Cancel invite</DropdownMenu.Item
						>
					</RowMenu>
				</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>

{#if editing}
	<EditDialog
		field={editing.field}
		onClose={() => (editing = null)}
		person={editing.person}
	/>
{/if}

<ConfirmDialog
	bind:open={removeOpen}
	confirmLabel="Remove"
	description={`Remove "${removing?.name ?? ""}"? Everything they created is handed over to you: this can't be undone.`}
	onConfirm={() => removeForm?.requestSubmit()}
	title="Remove user"
/>
