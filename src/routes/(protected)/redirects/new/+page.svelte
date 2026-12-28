<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import RedirectFields from "#lib/components/redirects/fields.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("New redirect"));

	let submitting = $state(false);
</script>

<div class="page">
	<PageHeader
		description="Send an address somewhere else, with no container."
		title="New redirect"
	/>

	<form
		action="?/create"
		class="section-card flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Adding the redirect",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				onSuccess: () => goto(resolve("redirects"), { refreshAll: true }),
				success: "Redirect added.",
			}),
		)}
	>
		{#if form?.error}
			<p class="text-bad">{form.error}</p>
		{/if}
		<RedirectFields
			sites={data.sites}
			values={{
				authRequired: false,
				destination: "",
				enabled: true,
				keepPath: true,
				permanent: true,
				proxy: false,
				siteId: null,
				source: "",
			}}
		/>
		<div class="flex gap-2">
			<Button disabled={submitting} type="submit">Add redirect</Button>
			<Button href={resolve("redirects")} variant="ghost">Cancel</Button>
		</div>
	</form>
</div>
