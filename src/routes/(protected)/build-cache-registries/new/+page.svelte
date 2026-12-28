<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import CacheRegistryFields from "#lib/components/registry/cache-fields.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { form } = $props();

	onMount(() => title.set("Add a build cache registry"));

	let submitting = $state(false);
</script>

<div class="page">
	<PageHeader
		description="Any Docker registry you can push to. It only keeps build layers, nothing deploys from it."
		title="Add a registry"
	/>

	<form
		action="?/create"
		class="section-card flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Adding the registry",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				onSuccess: () =>
					goto(resolve("build-cache-registries"), { refreshAll: true }),
				success: "Registry added.",
			}),
		)}
	>
		{#if form?.error}
			<p class="text-bad">{form.error}</p>
		{/if}
		<CacheRegistryFields />
		<div class="flex gap-2">
			<Button disabled={submitting} type="submit">Add registry</Button>
			<Button href={resolve("build-cache-registries")} variant="ghost"
				>Cancel</Button
			>
		</div>
	</form>
</div>
