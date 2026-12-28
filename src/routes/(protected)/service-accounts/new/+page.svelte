<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import type { Permissions } from "#lib/auth/permissions.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import PermissionPicker from "#lib/components/permission-picker.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("New service account"));

	let permissions = $state<Permissions>({});
	let creating = $state(false);
</script>

<div class="page">
	<PageHeader
		description="It gets an API key next, and never a password."
		title="New service account"
	/>

	<SettingsForm
		id="new-service-account"
		action="?/create"
		disabled={creating}
		submitLabel="Create"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't create the service account.",
				loading: "Creating the service account",
				onSettled: () => {
					creating = false;
				},
				onStart: () => {
					creating = true;
				},
				success: "Service account created.",
			}),
		)}
	>
		<SettingsField for="name" label="Name">
			<Input
				id="name"
				name="name"
				placeholder="ci-deploy"
				required
				type="text"
			/>
		</SettingsField>
		<PageSection
			description="With none, its keys only get through the login walls that list it."
			title="What it can do"
		>
			<PermissionPicker grantable={data.grantable} bind:value={permissions} />
		</PageSection>
	</SettingsForm>
</div>
