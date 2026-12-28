<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import ActionRow from "#lib/components/delivery/action-row.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set(`${data.provider.name}, Settings`));

	const isGithub = $derived(data.provider.kind === "github");
	const selfHostable = $derived(
		data.provider.kind === "gitlab" || data.provider.kind === "gitea",
	);

	let saving = $state(false);
	let deleteDialogOpen = $state(false);
	let deleteForm = $state<HTMLFormElement | null>(null);
</script>

<PageSection
	description={isGithub
		? "Only the name here changes, the GitHub App keeps its own on GitHub."
		: "A new client secret applies from the next connect."}
	title="Provider"
>
	<form
		id="git-provider-settings"
		class="grid gap-6 sm:grid-cols-2"
		action="?/update"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the provider.",
				loading: "Saving the provider",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: "Provider saved.",
			}),
		)}
	>
		<Field for="name" label="Name">
			<Input id="name" name="name" required value={data.provider.name} />
		</Field>
		{#if selfHostable}
			<Field for="baseUrl" label="Address">
				<Input
					id="baseUrl"
					name="baseUrl"
					placeholder={data.provider.kind === "gitlab"
						? "https://gitlab.com"
						: "https://git.example.com"}
					required={data.provider.kind === "gitea"}
					value={data.provider.baseUrl ?? ""}
				/>
			</Field>
		{/if}
		{#if !isGithub}
			<Field for="clientId" label="Client ID">
				<Input
					id="clientId"
					name="clientId"
					required
					value={data.provider.clientId}
				/>
			</Field>
			<Field
				for="clientSecret"
				hint="Leave it empty to keep the current one."
				label="Client secret"
			>
				<Input
					id="clientSecret"
					name="clientSecret"
					autocomplete="new-password"
					placeholder="Unchanged"
					type="password"
				/>
			</Field>
		{/if}
	</form>
	<div>
		<SaveButton
			form="git-provider-settings"
			label="Save changes"
			pending={saving}
		/>
	</div>
</PageSection>

<PageSection
	class="gap-2"
	description="Services built from this provider lose browsing, private clones and push webhooks."
	title="Danger zone"
>
	<div>
		<form
			action="?/setEnabled"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't change the provider.",
					loading: data.provider.enabled
						? "Disabling the provider"
						: "Enabling the provider",
					success: (result) =>
						result?.enabled ? "Provider enabled." : "Provider disabled.",
				}),
			)}
		>
			<input
				name="enabled"
				type="hidden"
				value={data.provider.enabled ? "false" : "true"}
			/>
			<ActionRow
				description={data.provider.enabled
					? "Keeps every connection, but nobody can connect until it's enabled again."
					: "Lets people connect again."}
				title={data.provider.enabled
					? "Disable this provider"
					: "Enable this provider"}
			>
				<Button
					type="submit"
					variant={data.provider.enabled ? "destructive" : "outline"}
				>
					{data.provider.enabled ? "Disable" : "Enable"}
				</Button>
			</ActionRow>
		</form>
		<form
			action="?/delete"
			method="POST"
			bind:this={deleteForm}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't delete the provider.",
					loading: "Deleting the provider",
					success: "Provider deleted.",
				}),
			)}
		>
			<ActionRow
				description={`Everyone connected to it loses that connection.${isGithub ? " The GitHub App itself stays on GitHub, delete it there too." : ""}`}
				title="Delete this provider"
			>
				<Button
					onclick={() => (deleteDialogOpen = true)}
					type="button"
					variant="destructive"
				>
					Delete
				</Button>
			</ActionRow>
		</form>
	</div>
</PageSection>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Delete provider"
	confirmPhrase={data.provider.name}
	description={`Delete "${data.provider.name}"? Anyone connected to it loses that connection. This can't be undone.`}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete git provider"
/>
