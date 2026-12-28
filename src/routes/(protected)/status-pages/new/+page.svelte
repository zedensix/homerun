<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import StatusPageFields from "#lib/components/status/page-fields.svelte";
	import type { StatusPagePick } from "#lib/status/page-members.js";
	import { title } from "#lib/store/title.js";
	import type { StatusPageScope } from "#lib/types.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("New status page"));

	let name = $state("");
	let slug = $state("");
	let description = $state("");
	let domains = $state("");
	let scope = $state<StatusPageScope>("global");
	let stackId = $state("");
	let isPublic = $state(false);
	let picks = $state<StatusPagePick[]>([]);
	let saving = $state(false);

	let slugTouched = $state(false);
	$effect(() => {
		if (!slugTouched) {
			slug = name
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, "-")
				.replace(/^-+|-+$/g, "");
		}
	});
</script>

<div class="page">
	<PageHeader title="New status page" />

	<SettingsForm
		id="new-status-page"
		disabled={saving}
		submitLabel="Create status page"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't create the status page.",
				loading: "Creating the status page",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: "Status page created.",
			}),
		)}
	>
		<StatusPageFields
			bind:name
			bind:slug
			bind:description
			bind:domains
			bind:scope
			bind:stackId
			bind:isPublic
			bind:picks
			errors={form?.errors}
			stacks={data.stacks}
			services={data.services}
		/>
		{#snippet actions()}
			<Button href={resolve("status-pages")} variant="outline">Cancel</Button>
		{/snippet}
	</SettingsForm>
</div>

<svelte:window
	onkeydown={() => {
		slugTouched = document.activeElement?.id === "slug" || slugTouched;
	}}
/>
