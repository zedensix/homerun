<script lang="ts">
	import { UserRound } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { tick } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import Mark from "#lib/components/mark.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatDate, timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let target = $state<{ name: string; userId: string } | null>(null);
	let confirming = $state(false);
	let revokeForm = $state<HTMLFormElement | undefined>();

	/** Opens the confirmation for one person, or for everyone when `grantee` is null. */
	function askRevoke(grantee: { name: string; userId: string } | null) {
		target = grantee;
		confirming = true;
	}

	/** Submits the revoke form once the hidden user id has caught up with the choice. */
	async function confirmRevoke() {
		await tick();
		revokeForm?.requestSubmit();
	}
</script>

<SettingsHeading
	description="Revoking signs someone out of {data.app
		.name}, and their next sign-in asks for consent again."
	title="People"
>
	{#snippet action()}
		{#if data.grantees.length > 1}
			<Button onclick={() => askRevoke(null)} variant="outline"
				>Revoke everyone</Button
			>
		{/if}
	{/snippet}
</SettingsHeading>

{#if data.grantees.length === 0}
	<EmptyState
		icon={UserRound}
		subtitle="People show up here once they sign in to {data.app.name}."
		title="Nobody yet"
	/>
{:else}
	<TableFrame label="People" minWidth="36rem">
		<thead>
			<tr>
				<th class="w-[40%]">Person</th>
				<th class="w-[30%]">Shares</th>
				<th class="w-[20%]">Last sign-in</th>
				<th class="w-[10%]"><span class="sr-only">Actions</span></th>
			</tr>
		</thead>
		<tbody>
			{#each data.grantees as grantee (grantee.userId)}
				<tr data-row>
					<th scope="row">
						<TableName detail={grantee.email} name={grantee.name}>
							{#snippet mark()}<Mark name={grantee.name} />{/snippet}
						</TableName>
					</th>
					<td>{grantee.scopes.join(", ")}</td>
					<td title={formatDate(grantee.lastAuthorizedAt)}>
						{grantee.lastAuthorizedAt
							? timeAgo(grantee.lastAuthorizedAt)
							: "Unknown"}
					</td>
					<td class="text-right">
						<RowMenu label="Actions for {grantee.name}">
							<DropdownMenu.Item
								onclick={() => askRevoke(grantee)}
								variant="destructive">Revoke</DropdownMenu.Item
							>
						</RowMenu>
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}

<form
	action="?/revoke"
	class="hidden"
	method="POST"
	bind:this={revokeForm}
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't revoke access.",
			loading: "Revoking access",
			success: (result) => {
				const count =
					(result as { revoked?: number } | undefined)?.revoked ?? 0;
				return count === 1
					? "Access revoked."
					: `Access revoked for ${count} people.`;
			},
		}),
	)}
>
	<input name="userId" type="hidden" value={target?.userId ?? ""} />
</form>

<ConfirmDialog
	confirmLabel="Revoke"
	description={target
		? `${target.name} is signed out of ${data.app.name} and has to consent again to use it.`
		: `Everyone is signed out of ${data.app.name} and has to consent again to use it.`}
	onConfirm={confirmRevoke}
	title={target
		? `Revoke ${target.name}'s access?`
		: "Revoke everyone's access?"}
	bind:open={confirming}
/>
