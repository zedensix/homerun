<script lang="ts">
	import { onMount } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import RedirectFields from "#lib/components/redirects/fields.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	const item = $derived(data.redirect);

	onMount(() => title.set("Edit redirect"));

	let submitting = $state(false);
</script>

<div class="page">
	<PageHeader
		description="Changes are live a moment after saving."
		title={item.source}
	/>

	<form
		id="redirect-settings"
		action="?/update"
		class="flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Saving the redirect",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Redirect saved.",
			}),
		)}
	>
		{#if form?.error}
			<p class="text-bad">{form.error}</p>
		{/if}
		<RedirectFields sites={data.sites} values={item} />
	</form>
	<div><SaveButton form="redirect-settings" pending={submitting} /></div>
</div>
