<script lang="ts">
	import { Button } from "@zedensix/ui/button";

	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	let clearing = $state(false);
</script>

<form
	action="?/clearErrors"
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
	<Button disabled={clearing} type="submit" variant="outline">
		Clear errors
	</Button>
</form>
