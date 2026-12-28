<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import type { Permissions } from "#lib/auth/permissions.js";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import PermissionPicker from "#lib/components/permission-picker.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set(`${data.account.name} · Settings`));

	let permissions = $derived<Permissions>(data.account.permissions);
	let deleteDialogOpen = $state(false);
	let deleteForm = $state<HTMLFormElement>();
</script>

<SettingsForm
	id="service-account-settings"
	action="?/update"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't save the service account.",
			loading: "Saving the service account",
			success: "Service account saved.",
		}),
	)}
>
	<SettingsField for="name" label="Name">
		<Input
			id="name"
			name="name"
			required
			type="text"
			value={data.account.name}
		/>
	</SettingsField>
	<PageSection
		description="With none, its keys only get through the login walls that list it."
		title="What it can do"
	>
		<PermissionPicker grantable={data.grantable} bind:value={permissions} />
	</PageSection>
</SettingsForm>

<PageSection title="Danger zone">
	<div class="border-border divide-border divide-y border-y">
		<form
			action="?/setDisabled"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't change the service account.",
					loading: data.account.disabled
						? "Enabling the service account"
						: "Disabling the service account",
					success: (result) =>
						result?.disabled
							? "Service account disabled."
							: "Service account enabled.",
				}),
			)}
		>
			<input
				name="disabled"
				type="hidden"
				value={data.account.disabled ? "false" : "true"}
			/>
			<SettingRow
				hint={data.account.disabled
					? "Its keys work again from their next request"
					: "Refuses its keys right away. A login wall it already passed lets it in for up to five more minutes"}
				label={data.account.disabled
					? "Turn this account back on"
					: "Turn this account off"}
			>
				<Button type="submit" variant="outline"
					>{data.account.disabled ? "Turn on" : "Turn off"}</Button
				>
			</SettingRow>
		</form>
		<form
			action="?/delete"
			bind:this={deleteForm}
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't delete the service account.",
					loading: "Deleting the service account",
					success: "Service account deleted.",
				}),
			)}
		>
			<SettingRow
				hint="Revokes its keys. What it created is handed over to you, and its activity stays"
				label="Delete this account"
			>
				<Button
					onclick={() => (deleteDialogOpen = true)}
					type="button"
					variant="destructive">Delete</Button
				>
			</SettingRow>
		</form>
	</div>
</PageSection>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Delete service account"
	confirmPhrase={data.account.name}
	description={`Deleting "${data.account.name}" revokes every key it has. This can't be undone.`}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete service account"
/>
