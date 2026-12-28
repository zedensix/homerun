<script lang="ts">
	import { Button } from "@zedensix/ui/button";

	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		app: { disabled: boolean; name: string };
	}

	const { app }: Props = $props();

	let pending = $state(false);
</script>

<form
	action="?/toggle"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: `Couldn't change ${app.name}.`,
			loading: app.disabled
				? `Turning ${app.name} on`
				: `Turning ${app.name} off`,
			onSettled: () => {
				pending = false;
			},
			onStart: () => {
				pending = true;
			},
			success: (result) =>
				result?.disabled
					? `${app.name} is off: it can't start new sign-ins.`
					: `${app.name} is on.`,
		}),
	)}
>
	<Button disabled={pending} type="submit" variant="outline"
		>{app.disabled ? "Turn on" : "Turn off"}</Button
	>
</form>
