<script lang="ts">
	import { Eraser } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	let clearing = $state(false);
</script>

<form
	action="?/clearErrors"
	class="mt-2 flex justify-end"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't clear the errors.",
			loading: "Clearing errors",
			onSettled: () => {
				clearing = false;
			},
			onStart: () => {
				clearing = true;
			},
			success: "Errors cleared.",
		}),
	)}
>
	<Button disabled={clearing} size="sm" type="submit" variant="ghost">
		<Eraser class="size-3.5" />
		Clear errors
	</Button>
</form>
