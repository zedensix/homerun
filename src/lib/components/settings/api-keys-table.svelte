<script lang="ts">
	import { goto } from "$app/navigation";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import type { Permissions } from "#lib/auth/permissions.js";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatDate, SECRET_MASK, timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import { permissionSummary } from "./permission-summary.js";

	interface ApiKey {
		enabled?: boolean;
		expiresAt: Date | string | null;
		id: string;
		lastRequest: Date | string | null;
		name: string | null;
		/** Null for a key that may do everything its account can, unset when keys don't carry any. */
		permissions?: Permissions | null;
		prefix: string | null;
		start: string | null;
	}

	interface Props {
		/** The page that edits a key, for keys that can be edited. */
		editHref?: (id: string) => string;
		keys: ApiKey[];
	}

	const { editHref, keys }: Props = $props();

	const withPermissions = $derived(
		keys.some((key) => key.permissions !== undefined),
	);

	let revoking = $state<ApiKey | null>(null);
	let revokeOpen = $state(false);
	let form = $state<HTMLFormElement>();

	/** When the key stops working, or why it already has. */
	function expiry(key: ApiKey): { dead: boolean; label: string } {
		if (key.enabled === false) {
			return { dead: true, label: "Turned off" };
		}
		if (!key.expiresAt) {
			return { dead: false, label: "Never" };
		}
		const expiresAt = new Date(key.expiresAt);
		return expiresAt.getTime() < Date.now()
			? { dead: true, label: "Expired" }
			: { dead: false, label: formatDate(expiresAt) };
	}
</script>

<form
	action="?/revoke"
	bind:this={form}
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't revoke that key.",
			loading: "Revoking the key",
			success: "Key revoked.",
		}),
	)}
>
	<input name="keyId" type="hidden" value={revoking?.id ?? ""} />
</form>

<TableFrame label="API keys" minWidth="35rem">
	<thead>
		<tr>
			<th class={withPermissions ? "w-[32%]" : "w-[50%]"}>Key</th>
			{#if withPermissions}<th class="w-[26%]">Can</th>{/if}
			<th class="w-[16%]">Last used</th>
			<th class="w-[16%]">Expires</th>
			<th class="w-[10%]"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each keys as key (key.id)}
			{const name = $derived(key.name ?? "Unnamed key")}
			{const ends = $derived(expiry(key))}
			<tr data-row>
				<th scope="row">
					<TableName
						detail="{key.prefix ?? ''}{key.start ?? SECRET_MASK}…"
						href={editHref?.(key.id)}
						{name}
					/>
				</th>
				{#if withPermissions}
					<td>
						{key.permissions
							? permissionSummary(key.permissions)
							: "Everything you can"}
					</td>
				{/if}
				<td>{key.lastRequest ? timeAgo(key.lastRequest) : "Never"}</td>
				<td class={ends.dead ? "text-bad!" : ""}>{ends.label}</td>
				<td class="text-right">
					<RowMenu label="Actions for {name}">
						{#if editHref}
							<DropdownMenu.Item onclick={() => goto(editHref(key.id))}
								>Edit</DropdownMenu.Item
							>
						{/if}
						<DropdownMenu.Item
							onclick={() => {
								revoking = key;
								revokeOpen = true;
							}}
							variant="destructive">Revoke</DropdownMenu.Item
						>
					</RowMenu>
				</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>

<ConfirmDialog
	bind:open={revokeOpen}
	confirmLabel="Revoke"
	description={`Revoke "${revoking?.name ?? "this key"}"? Anything using this key will stop working immediately.`}
	onConfirm={() => form?.requestSubmit()}
	title="Revoke API key"
/>
