<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount, tick } from "svelte";

	import BucketAccessKeys from "#lib/components/bucket/access-keys.svelte";
	import BucketConnection from "#lib/components/bucket/connection.svelte";
	import CheckBox from "#lib/components/check-box.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import CopyBox from "#lib/components/copy/box.svelte";
	import DangerRow from "#lib/components/data/danger-row.svelte";
	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { objectCountLabel } from "#lib/storage/object-storage.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatBytes } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set(`Object storage · ${data.bucket}`));

	let days = $derived(
		data.detail.expirationDays === null
			? ""
			: String(data.detail.expirationDays),
	);
	let savingLifecycle = $state(false);
	let isPublic = $derived(data.isPublic);
	let savingPublic = $state(false);
	let confirmOpen = $state(false);
	let purgeOpen = $state(false);
	let emptyOpen = $state(false);
	let emptyFirst = $state(false);
	let deleteForm: HTMLFormElement | undefined = $state();
	let emptyForm: HTMLFormElement | undefined = $state();

	async function submitDelete(empty: boolean) {
		emptyFirst = empty;
		await tick();
		deleteForm?.requestSubmit();
	}
</script>

<PageSection title="Connection">
	{#snippet action()}
		<span class="text-text-muted">
			{#await data.usage}
				Counting
			{:then usage}
				{usage
					? `${objectCountLabel(usage.objects, usage.capped)}, ${formatBytes(usage.bytes)}${usage.capped ? "+" : ""}`
					: "Usage unknown"}
			{/await}
		</span>
	{/snippet}
	<div class="-mx-5 -my-4">
		<BucketConnection
			builtin={data.store.kind === "garage"}
			endpoint={data.detail.endpoint}
			region={data.detail.region}
		/>
	</div>
</PageSection>

<PageSection
	description="Lets anyone with a file's link download it, without signing in."
	title="Public access"
>
	<form
		id="bucket-public"
		class="flex flex-col gap-5"
		action="?/setPublic"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't change the bucket's access.",
				loading: "Saving",
				onSettled: () => {
					savingPublic = false;
				},
				onStart: () => {
					savingPublic = true;
				},
				success: "Saved.",
			}),
		)}
	>
		<div class="border-border border-t">
			<CheckBox
				helperText="Listing and uploading still need an access key."
				id="bucketPublic"
				label="Public"
				name="public"
				bind:checked={isPublic}
			/>
		</div>
		{#if data.isPublic}
			<div>
				<p class="text-text-subtle mb-1.5 text-xs">Objects are served under</p>
				<CopyBox label="public URL" value={`${data.publicUrl}<key>`} />
			</div>
		{/if}
	</form>
	<div>
		<SaveButton
			disabled={isPublic === data.isPublic}
			form="bucket-public"
			pending={savingPublic}
		/>
	</div>
</PageSection>

<PageSection
	description="Deletes files this many days after they were written."
	title="Expiry"
>
	<form
		id="bucket-lifecycle"
		action="?/setExpiration"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the lifecycle.",
				loading: "Saving the lifecycle",
				onSettled: () => {
					savingLifecycle = false;
				},
				onStart: () => {
					savingLifecycle = true;
				},
				success: "Lifecycle saved.",
			}),
		)}
	>
		<div class="sm:w-1/3">
			<label class={labelClass} for="expirationDays"
				>Expire objects after (days)</label
			>
			<input
				id="expirationDays"
				class={inputClass}
				inputmode="numeric"
				min="1"
				name="days"
				placeholder="Never"
				type="number"
				bind:value={days}
			/>
		</div>
	</form>
	<div><SaveButton form="bucket-lifecycle" pending={savingLifecycle} /></div>
</PageSection>

<BucketAccessKeys
	createdKey={form?.createdKey ?? null}
	endpoint={data.detail.endpoint}
	keys={data.detail.keys}
	region={data.detail.region}
/>

<PageSection
	description="Adds this bucket as a destination for volume backups."
	title="Volume backups"
>
	<form
		action="?/useAsBackupDestination"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't add the backup destination.",
				loading: "Adding the backup destination",
				success: "Backup destination added.",
			}),
		)}
	>
		<Button type="submit" variant="outline">Use for backups</Button>
	</form>
	{#if form?.destinationId}
		<p class="text-text-muted">
			Added.
			<a
				class="text-accent hover:underline"
				href={resolve("/(protected)/s3-destinations/[destinationId]", {
					destinationId: form.destinationId,
				})}>Open the destination</a
			>
			to test it, then pick it on a volume.
		</p>
	{/if}
</PageSection>

<PageSection title="Danger zone">
	<div>
		<DangerRow
			description="Deletes every file. The bucket, its keys and settings stay."
			title="Empty this bucket"
		>
			<form
				bind:this={emptyForm}
				action="?/emptyBucket"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't empty that bucket.",
						loading: `Emptying ${data.bucket}`,
						success: (result) =>
							`Deleted ${objectCountLabel(Number(result?.emptied ?? 0), false)}.`,
					}),
				)}
			>
				<Button
					onclick={() => {
						emptyOpen = true;
					}}
					type="button"
					variant="outline"
				>
					Empty bucket
				</Button>
			</form>
		</DangerRow>
		<DangerRow
			description="Backups or Terraform projects kept in it stop working."
			title="Delete this bucket"
		>
			<form
				bind:this={deleteForm}
				action="?/deleteBucket"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't delete that bucket.",
						loading: `Deleting ${data.bucket}`,
						onSuccess: () => goto(resolve("/(protected)/object-storage")),
						success: "Bucket deleted.",
					}),
				)}
			>
				<input name="empty" type="hidden" value={emptyFirst ? "on" : ""} />
				<Button
					onclick={() => {
						confirmOpen = true;
					}}
					type="button"
					variant="destructive"
				>
					Delete bucket
				</Button>
			</form>
		</DangerRow>
	</div>
</PageSection>

<ConfirmDialog
	bind:open={confirmOpen}
	confirmLabel="Delete"
	confirmPhrase={data.bucket}
	description="Delete only works on an empty bucket. Empty and delete removes every object first. A backup destination or Terraform project pointing at it stops working."
	onConfirm={() => submitDelete(false)}
	onSecondary={() => {
		purgeOpen = true;
	}}
	secondaryLabel="Empty and delete"
	title="Delete {data.bucket}?"
/>

<ConfirmDialog
	bind:open={purgeOpen}
	confirmLabel="Empty and delete"
	description="Every object in {data.bucket} is deleted, then the bucket itself. None of it can be recovered."
	onConfirm={() => submitDelete(true)}
	title="Delete {data.bucket} and everything in it?"
/>

<ConfirmDialog
	bind:open={emptyOpen}
	confirmLabel="Empty"
	confirmPhrase={data.bucket}
	description="Every object in {data.bucket} is deleted. The bucket, its keys and settings stay. None of the objects can be recovered."
	onConfirm={() => emptyForm?.requestSubmit()}
	title="Empty {data.bucket}?"
/>
