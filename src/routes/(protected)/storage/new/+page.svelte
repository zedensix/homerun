<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import NewVolumeFields from "#lib/components/new-volume-fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { form } = $props();

	onMount(() => title.set("New volume"));

	let submitting = $state(false);
	let kind = $state<"bind" | "volume">("volume");
</script>

<div class="page">
	<PageHeader
		description="Files your services keep between deploys."
		title="New volume"
	/>

	<form
		action="?/create"
		class="section-card flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Creating the volume",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Volume created.",
			}),
		)}
	>
		{#if form?.error}
			<Alert>
				{form.error}
			</Alert>
		{/if}

		<NewVolumeFields bind:kind />

		<div class="flex gap-2">
			<Button disabled={submitting} type="submit">
				{#if submitting}<Spinner />{/if}
				Create volume
			</Button>
			<Button href={resolve("storage")} variant="ghost">Cancel</Button>
		</div>
	</form>
</div>
