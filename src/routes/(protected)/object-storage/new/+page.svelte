<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import CheckBox from "#lib/components/check-box.svelte";
	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import ObjectStoreSelect from "#lib/components/object-store/select.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let storeId = $state("");
	let bucket = $state("");
	let isPublic = $state(false);
	let creating = $state(false);

	$effect(() => {
		if (!storeId && data.stores.length > 0) {
			storeId = data.stores[0].id;
		}
	});
</script>

<div class="page">
	<PageHeader
		description="S3 buckets, on this server or a provider you connect."
		title="New bucket"
	/>

	<div class="section-card flex flex-col gap-6">
		<form
			id="new-bucket"
			class="grid gap-6 sm:grid-cols-2"
			action="?/createBucket"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't create that bucket.",
					loading: "Creating the bucket",
					onSettled: () => {
						creating = false;
					},
					onStart: () => {
						creating = true;
					},
					onSuccess: async (result) => {
						if (
							typeof result?.bucket === "string" &&
							typeof result.storeId === "string"
						) {
							await goto(
								resolve(
									"/(protected)/object-storage/[storeId]/buckets/[bucket]",
									{
										bucket: result.bucket,
										storeId: result.storeId,
									},
								),
							);
						}
					},
					success: "Bucket created.",
				}),
			)}
		>
			<div>
				<label class={labelClass} for="bucketStore">Store</label>
				<ObjectStoreSelect
					id="bucketStore"
					name="storeId"
					stores={data.stores}
					bind:value={storeId}
				/>
			</div>
			<div>
				<label class={labelClass} for="bucketName">Name</label>
				<input
					id="bucketName"
					class={inputClass}
					autocomplete="off"
					name="bucket"
					placeholder="assets"
					required
					bind:value={bucket}
				/>
				<p class="text-text-subtle mt-1.5 text-xs">
					3 to 63 lowercase letters, digits, dots or dashes. Most providers want
					it unique worldwide.
				</p>
			</div>
			<div class="border-border border-t sm:col-span-2">
				<CheckBox
					helperText="Anyone with a link can download its files. Listing and uploading still need a key."
					id="bucketPublic"
					label="Public"
					name="public"
					bind:checked={isPublic}
				/>
			</div>
		</form>

		<div class="flex gap-2">
			<SaveButton
				disabled={!bucket || !storeId}
				form="new-bucket"
				label="Create bucket"
				pending={creating}
				saveUnchanged
			/>
			<Button href={resolve("object-storage")} variant="ghost">Cancel</Button>
		</div>
	</div>
</div>
