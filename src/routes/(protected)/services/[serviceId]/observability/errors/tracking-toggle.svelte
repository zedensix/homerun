<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { enabled, serviceId }: { enabled: boolean; serviceId: string } =
		$props();

	let pending = $state(false);
</script>

<form
	action="{resolve('/(protected)/services/[serviceId]/observability/errors', {
		serviceId,
	})}?/{enabled ? 'disable' : 'enable'}"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't change error tracking.",
			loading: enabled
				? "Turning error tracking off"
				: "Turning error tracking on",
			onSettled: () => {
				pending = false;
			},
			onStart: () => {
				pending = true;
			},
			success: (result) =>
				result?.enabled ? "Error tracking is on." : "Error tracking is off.",
		}),
	)}
>
	<Button
		disabled={pending}
		loading={pending}
		type="submit"
		variant={enabled ? "outline" : "default"}
	>
		{enabled ? "Turn off" : "Turn on error tracking"}
	</Button>
</form>
