<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import DangerRow from "#lib/components/data/danger-row.svelte";
	import ObjectStoreFields from "#lib/components/object-store/fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set(`Object storage · ${data.store.name}`));

	let saving = $state(false);
	let confirmOpen = $state(false);
	let deleteForm: HTMLFormElement | undefined = $state();
</script>

<div class="page">
	<PageHeader description={data.store.endpoint} title={data.store.name}>
		{#snippet actions()}
			<form
				action="?/test"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "The store didn't answer.",
						loading: "Testing the store",
						success: (result) =>
							`It answers: ${String(result?.buckets ?? 0)} buckets visible.`,
					}),
				)}
			>
				<Button type="submit" variant="outline">Test</Button>
			</form>
		{/snippet}
	</PageHeader>

	<PageSection
		description="The connection is checked before it's saved."
		title="Connection"
	>
		<form
			id="edit-store"
			action="?/update"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the store.",
					loading: "Checking the store",
					onSettled: () => {
						saving = false;
					},
					onStart: () => {
						saving = true;
					},
					success: "Store saved.",
				}),
			)}
		>
			<ObjectStoreFields
				accessKeyId={data.store.accessKeyId}
				endpoint={data.store.endpoint}
				keepSecret
				name={data.store.name}
				region={data.store.region}
			/>
		</form>
		<div><SaveButton form="edit-store" pending={saving} /></div>
	</PageSection>

	<PageSection title="Danger zone">
		<div>
			<DangerRow
				description="Its buckets and files stay on the provider."
				title="Remove this store"
			>
				<form
					bind:this={deleteForm}
					action="?/delete"
					method="POST"
					{@attach enhanced(
						enhanceToast({
							error: "Couldn't remove the store.",
							loading: "Removing the store",
							onSuccess: () =>
								goto(resolve("/(protected)/object-storage/stores")),
							success: "Store removed.",
						}),
					)}
				>
					<Button
						onclick={() => {
							confirmOpen = true;
						}}
						type="button"
						variant="destructive"
					>
						Remove store
					</Button>
				</form>
			</DangerRow>
		</div>
	</PageSection>
</div>

<ConfirmDialog
	bind:open={confirmOpen}
	confirmLabel="Remove"
	description="Homerun forgets the connection and every Terraform state project kept on it. The buckets and their objects stay on the provider."
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Remove {data.store.name}?"
/>
