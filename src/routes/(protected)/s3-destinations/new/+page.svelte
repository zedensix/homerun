<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import BackupDestinationFields from "#lib/components/backups/destination-fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { form } = $props();

	onMount(() => title.set("New Backup Destination"));

	let submitting = $state(false);
</script>

<div class="page">
	<PageHeader
		description="A bucket, a NAS or another server your backups are sent to."
		title="Add a backup destination"
	/>

	<form
		action="?/create"
		class="section-card flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Adding the destination",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				onSuccess: (data) =>
					goto(
						resolve("/(protected)/s3-destinations/[destinationId]", {
							destinationId: String(data?.destinationId),
						}),
						{ refreshAll: true },
					),
				success: "Destination added.",
			}),
		)}
	>
		{#if form?.error}
			<p class="text-bad">{form.error}</p>
		{/if}
		<BackupDestinationFields />

		<div class="flex gap-2">
			<Button disabled={submitting} type="submit">Add destination</Button>
			<Button href={resolve("s3-destinations")} variant="ghost">Cancel</Button>
		</div>
	</form>
</div>
