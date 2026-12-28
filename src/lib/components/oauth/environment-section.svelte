<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { Input } from "@zedensix/ui/input";
	import { untrack } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import OauthEnvironmentFields, {
		type OauthEnvironmentFieldValues,
	} from "#lib/components/oauth/environment-fields.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { OauthClientSecretSummary } from "#lib/dto/oauth/client-secret-dto.js";
	import type { OauthClientEnvironment } from "#lib/server/db/schema.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatDate, SECRET_MASK, timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		canDelete: boolean;
		confidential: boolean;
		environment: OauthClientEnvironment;
		secrets: OauthClientSecretSummary[];
	}

	const { canDelete, confidential, environment, secrets }: Props = $props();

	const values = $state<OauthEnvironmentFieldValues>(
		untrack(() => ({
			allowedOrigins:
				environment.allowedOrigins.length > 0
					? [...environment.allowedOrigins]
					: [""],
			allowLocalhost: environment.allowLocalhost,
			name: environment.name,
			redirectUris: [...environment.redirectUris],
		})),
	);

	let saving = $state(false);
	let confirmingDelete = $state(false);
	let revoking = $state<OauthClientSecretSummary | null>(null);
	let confirmingRevoke = $state(false);
	let deleteForm = $state<HTMLFormElement | undefined>();
	let revokeForm = $state<HTMLFormElement | undefined>();
	let label = $state("");
</script>

<PageSection title={environment.name}>
	{#snippet action()}
		{#if canDelete}
			<Button
				onclick={() => {
					confirmingDelete = true;
				}}
				variant="outline">Delete environment</Button
			>
		{/if}
	{/snippet}

	<SettingsForm
		id="oauth-environment-{environment.id}"
		action="?/updateEnvironment"
		disabled={saving}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the environment.",
				loading: "Saving the environment",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: "Environment saved.",
			}),
		)}
	>
		<input name="environmentId" type="hidden" value={environment.id} />
		<OauthEnvironmentFields idPrefix={environment.id} {values} />
	</SettingsForm>

	{#if confidential}
		<div class="flex flex-col gap-3 pt-2">
			<div class="flex flex-col gap-0.5">
				<h3 class="text-text font-semibold">Client secrets</h3>
				<p class="text-text-subtle text-xs">
					To change one without downtime, add a new one, switch the app over,
					then revoke the old one.
				</p>
			</div>
			{#if secrets.length === 0}
				<p class="text-text-muted">
					No secret yet: the app can't sign anyone in from this environment.
				</p>
			{:else}
				<TableFrame label="{environment.name} secrets" minWidth="32rem">
					<thead>
						<tr>
							<th class="w-[40%]">Secret</th>
							<th class="w-[25%]">Created</th>
							<th class="w-[25%]">Last used</th>
							<th class="w-[10%]"><span class="sr-only">Actions</span></th>
						</tr>
					</thead>
					<tbody>
						{#each secrets as secret (secret.id)}
							<tr data-row>
								<th scope="row">
									<TableName
										detail="{SECRET_MASK}{secret.hint}"
										name={secret.label}
									/>
								</th>
								<td title={formatDate(secret.createdAt)}
									>{timeAgo(secret.createdAt)}</td
								>
								<td
									>{secret.lastUsedAt
										? timeAgo(secret.lastUsedAt)
										: "Never"}</td
								>
								<td class="text-right">
									<RowMenu label="Actions for {secret.label}">
										<DropdownMenu.Item
											onclick={() => {
												revoking = secret;
												confirmingRevoke = true;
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
				action="?/issueSecret"
				class="flex flex-wrap items-center gap-2"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't create the secret.",
						loading: "Creating a secret",
						onSuccess: () => {
							label = "";
						},
						success: "Secret created. Copy it from the top of the page.",
					}),
				)}
			>
				<input name="environmentId" type="hidden" value={environment.id} />
				<Input
					aria-label="Secret label"
					class="w-64 max-w-full"
					maxlength={64}
					name="label"
					placeholder="Label"
					bind:value={label}
				/>
				<Button type="submit" variant="outline">New secret</Button>
			</form>
		</div>
	{/if}
</PageSection>

<form
	action="?/deleteEnvironment"
	method="POST"
	bind:this={deleteForm}
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't delete the environment.",
			loading: "Deleting the environment",
			success: "Environment deleted.",
		}),
	)}
>
	<input name="environmentId" type="hidden" value={environment.id} />
</form>

<form
	action="?/revokeSecret"
	method="POST"
	bind:this={revokeForm}
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't revoke the secret.",
			loading: "Revoking the secret",
			success: "Secret revoked.",
		}),
	)}
>
	<input name="secretId" type="hidden" value={revoking?.id ?? ""} />
</form>

<ConfirmDialog
	confirmLabel="Delete environment"
	confirmPhrase={environment.name}
	description="Its callback URLs stop being accepted and its secrets stop working at once."
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete the {environment.name} environment?"
	bind:open={confirmingDelete}
/>

<ConfirmDialog
	confirmLabel="Revoke secret"
	description="Anything still using it can't sign anyone in from the moment you confirm."
	onConfirm={() => revokeForm?.requestSubmit()}
	title="Revoke {revoking?.label ?? 'this secret'}?"
	bind:open={confirmingRevoke}
/>
