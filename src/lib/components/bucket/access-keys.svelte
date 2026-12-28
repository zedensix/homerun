<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { Input } from "@zedensix/ui/input";

	import CheckBox from "#lib/components/check-box.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import CopyBox from "#lib/components/copy/box.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { GarageBucketKey } from "#lib/services/s3/garage-admin.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		createdKey: {
			accessKeyId: string;
			name: string;
			secretAccessKey: string;
		} | null;
		endpoint: string;
		keys: GarageBucketKey[] | null;
		region: string;
	}

	const { createdKey, endpoint, keys, region }: Props = $props();

	let name = $state("");
	let read = $state(true);
	let write = $state(true);
	let owner = $state(false);
	let confirmOpen = $state(false);
	let revoking = $state<GarageBucketKey | null>(null);
	let revokeForm = $state<HTMLFormElement>();

	function permissionsLabel(key: GarageBucketKey): string {
		const granted = [
			key.permissions.read ? "read" : null,
			key.permissions.write ? "write" : null,
			key.permissions.owner ? "owner" : null,
		].filter(Boolean);
		return granted.length > 0 ? granted.join(", ") : "no access";
	}
</script>

<PageSection
	description={keys === null
		? "This store's keys are managed in its provider's console."
		: "Each key opens this bucket only."}
	title="Access keys"
>
	{#if keys !== null}
		{#if createdKey}
			<div class="flex flex-col gap-3">
				<p>
					<span class="text-text font-semibold"
						>{createdKey.name} is ready.</span
					>
					<span class="text-text-muted"
						>This is the only time its secret is shown, so copy it now.</span
					>
				</p>
				<CopyBox
					value={`AWS_ACCESS_KEY_ID=${createdKey.accessKeyId}\nAWS_SECRET_ACCESS_KEY=${createdKey.secretAccessKey}\nAWS_REGION=${region}\nAWS_ENDPOINT_URL=${endpoint}`}
				/>
			</div>
		{/if}

		{#if keys.length > 0}
			<TableFrame label="Access keys" minWidth="35rem">
				<thead>
					<tr>
						<th class="w-[60%]" scope="col">Key</th>
						<th class="w-[30%]" scope="col">Can</th>
						<th class="w-[10%]" scope="col"
							><span class="sr-only">Actions</span></th
						>
					</tr>
				</thead>
				<tbody>
					{#each keys as key (key.accessKeyId)}
						{const label = $derived(key.name || key.accessKeyId)}
						<tr data-row>
							<th scope="row">
								<TableName detail={key.accessKeyId} name={label} />
							</th>
							<td>{permissionsLabel(key)}</td>
							<td class="text-right">
								<RowMenu label="Actions for {label}">
									<DropdownMenu.Item
										onclick={() => {
											revoking = key;
											confirmOpen = true;
										}}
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
			action="?/createKey"
			class="flex flex-col gap-5"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't create that key.",
					loading: "Creating the key",
					onSuccess: () => {
						name = "";
					},
					success: "Key created.",
				}),
			)}
		>
			<Field class="max-w-sm" for="keyName" label="Name">
				<Input
					autocomplete="off"
					id="keyName"
					name="name"
					placeholder="ci-uploads"
					required
					bind:value={name}
				/>
			</Field>
			<div class="border-border border-t">
				<CheckBox
					helperText="List and download objects."
					id="keyRead"
					label="Read"
					name="read"
					bind:checked={read}
				/>
				<CheckBox
					helperText="Upload and delete objects."
					id="keyWrite"
					label="Write"
					name="write"
					bind:checked={write}
				/>
				<CheckBox
					helperText="Change the bucket's settings, lifecycle included."
					id="keyOwner"
					label="Owner"
					name="owner"
					bind:checked={owner}
				/>
			</div>
			<Button
				class="self-start"
				disabled={!name || !(read || write || owner)}
				type="submit"
			>
				Create key
			</Button>
		</form>
	{/if}
</PageSection>

<form
	action="?/revokeKey"
	bind:this={revokeForm}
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
	<input name="accessKeyId" type="hidden" value={revoking?.accessKeyId ?? ""} />
</form>

<ConfirmDialog
	bind:open={confirmOpen}
	confirmLabel="Revoke"
	description="The key is deleted on the store, so anything using it loses access to every bucket straight away."
	onConfirm={() => revokeForm?.requestSubmit()}
	title="Revoke {revoking?.name || revoking?.accessKeyId}?"
/>
