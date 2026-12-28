<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import ObjectStoreFields from "#lib/components/object-store/fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	let connecting = $state(false);
</script>

<div class="page">
	<PageHeader
		description="Any S3-compatible provider. The keys are checked before they're saved."
		title="Connect a store"
	/>

	<div class="section-card flex flex-col gap-6">
		<form
			id="connect-store"
			action="{resolve('object-storage/stores')}?/create"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't connect that store.",
					loading: "Checking the store",
					onSettled: () => {
						connecting = false;
					},
					onStart: () => {
						connecting = true;
					},
					onSuccess: () => {
						void goto(resolve("object-storage/stores"), { refreshAll: true });
					},
					success: "Store connected.",
				}),
			)}
		>
			<ObjectStoreFields />
		</form>

		<div class="flex gap-2">
			<SaveButton
				form="connect-store"
				label="Connect"
				pending={connecting}
				saveUnchanged
			/>
			<Button href={resolve("object-storage/stores")} variant="ghost"
				>Cancel</Button
			>
		</div>
	</div>
</div>
