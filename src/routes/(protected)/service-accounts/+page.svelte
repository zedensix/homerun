<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Bot, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PeopleShell from "#lib/components/settings/people-shell.svelte";
	import { permissionSummary } from "#lib/components/settings/permission-summary.js";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { timeAgo } from "#lib/ui/formatting.js";

	const { data } = $props();
</script>

<PeopleShell active="accounts">
	{#snippet action()}
		<Button href={resolve("service-accounts/new")}>
			<Plus class="size-4" />
			New service account
		</Button>
	{/snippet}

	<div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
		<p class="text-text-muted">
			For CI and scripts. They use API keys and cannot sign in.
		</p>
		{#if data.accounts.length > 0}
			<a
				class="text-accent font-semibold hover:underline"
				href={resolve("service-accounts/activity")}>Activity</a
			>
		{/if}
	</div>

	{#if data.accounts.length === 0}
		<EmptyState
			icon={Bot}
			subtitle="One lets a CI job through a preview's login wall."
			title="No service accounts yet"
		/>
	{:else}
		<TableFrame label="Service accounts" minWidth="35rem">
			<thead>
				<tr>
					<th class="w-[34%]">Account</th>
					<th class="w-[32%]">Can</th>
					<th class="w-[10%]">Keys</th>
					<th class="w-[14%]">Last used</th>
					<th class="w-[10%]"><span class="sr-only">Actions</span></th>
				</tr>
			</thead>
			<tbody>
				{#each data.accounts as account (account.id)}
					{const params = $derived({ accountId: account.id })}
					<tr data-row>
						<th scope="row">
							<TableName
								href={resolve(
									"/(protected)/service-accounts/[accountId]",
									params,
								)}
								name={account.name}
							/>
						</th>
						<td>
							{account.disabled
								? "Nothing, turned off"
								: permissionSummary(account.permissions)}
						</td>
						<td class="tabular-nums">{account.keyCount}</td>
						<td>
							{account.lastUsedAt ? timeAgo(account.lastUsedAt) : "Never"}
						</td>
						<td class="text-right">
							<RowMenu label="Actions for {account.name}">
								<DropdownMenu.Item
									onclick={() =>
										goto(
											resolve(
												"/(protected)/service-accounts/[accountId]/keys/new",
												params,
											),
										)}>New API key</DropdownMenu.Item
								>
								<DropdownMenu.Item
									onclick={() =>
										goto(
											resolve(
												"/(protected)/service-accounts/[accountId]/activity",
												params,
											),
										)}>Activity</DropdownMenu.Item
								>
								<DropdownMenu.Item
									onclick={() =>
										goto(
											resolve(
												"/(protected)/service-accounts/[accountId]/settings",
												params,
											),
										)}>Settings</DropdownMenu.Item
								>
							</RowMenu>
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</PeopleShell>
