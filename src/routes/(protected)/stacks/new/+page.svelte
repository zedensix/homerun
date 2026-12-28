<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { Spinner } from "@zedensix/ui/spinner";
	import { Textarea } from "@zedensix/ui/textarea";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import { slugify, stackScopedSlug } from "#lib/util/slug.js";

	const { data, form } = $props();

	onMount(() => title.set("New stack"));

	let submitting = $state(false);
	let name = $state("");
	let slug = $state("");
	let slugTouched = $state(false);

	function onNameInput() {
		if (!slugTouched) {
			slug = stackScopedSlug(data.parent?.slug, slugify(name));
		}
	}

	function onSlugInput() {
		slugTouched = true;
	}
</script>

<div class="page">
	<PageHeader
		description={data.parent
			? `Inside ${data.parent.path}.`
			: "Services in a stack reach each other by name."}
		title={data.parent ? "New stack inside" : "New stack"}
	/>

	<form
		action="?/create"
		class="section-card flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Creating the stack",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Stack created.",
			}),
		)}
	>
		<input name="parentId" type="hidden" value={data.parent?.id ?? ""} />

		{#if form?.error}
			<Alert>{form.error}</Alert>
		{/if}

		<div class="grid gap-6 sm:grid-cols-2">
			<Field for="name" label="Name">
				<Input
					id="name"
					name="name"
					oninput={onNameInput}
					placeholder="Marketing site"
					required
					type="text"
					bind:value={name}
				/>
			</Field>
			<Field
				for="slug"
				hint="Starts the address of every service in it, like {slug ||
					'marketing-site'}-web.example.com."
				label="Short name"
			>
				<Input
					class="font-mono text-[0.8125rem]"
					id="slug"
					name="slug"
					oninput={onSlugInput}
					pattern={"[a-z0-9-]{1,63}"}
					placeholder="marketing-site"
					required
					type="text"
					bind:value={slug}
				/>
			</Field>
			<Field
				class="col-span-full"
				for="description"
				label="Description"
				optional
			>
				<Textarea
					class="resize-none"
					id="description"
					name="description"
					rows={2}
				/>
			</Field>
		</div>

		<div class="flex gap-3">
			<Button disabled={submitting} type="submit">
				{#if submitting}
					<Spinner />
					Creating…
				{:else}
					Create stack
				{/if}
			</Button>
			<Button href={resolve("stacks")} variant="ghost">Cancel</Button>
		</div>
	</form>
</div>
