<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";

	import Field from "#lib/components/delivery/field.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { backHref, description }: { backHref: string; description: string } =
		$props();

	let creating = $state(false);
</script>

<PageSection {description} title="New token">
	<form
		action="?/create"
		class="flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't create that token.",
				loading: "Creating the token",
				onSettled: () => {
					creating = false;
				},
				onStart: () => {
					creating = true;
				},
				success: "Token created.",
			}),
		)}
	>
		<Field
			class="sm:max-w-100"
			for="username"
			hint="One per person or CI job, so you can revoke just that one."
			label="Username"
		>
			<Input
				id="username"
				autocomplete="off"
				name="username"
				placeholder="ci-pipeline"
				required
			/>
		</Field>
		<div class="flex gap-2">
			<Button disabled={creating} type="submit">Create token</Button>
			<Button href={backHref} variant="ghost">Cancel</Button>
		</div>
	</form>
</PageSection>
