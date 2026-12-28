<script lang="ts">
	import { Switch } from "@zedensix/ui/switch";

	import { enhanced } from "#lib/ui/enhance.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";

	interface Props {
		enabled: boolean;
		/** The form field carrying the id. */
		field: string;
		id: string;
		name: string;
	}

	const { enabled, field, id, name }: Props = $props();

	let form = $state<HTMLFormElement>();
</script>

<form
	bind:this={form}
	class="relative z-10 flex w-fit"
	action="?/toggle"
	method="POST"
	{@attach enhanced(
		queuedJobToast({
			error: `Couldn't change ${name}.`,
			loading: enabled ? `Turning ${name} off` : `Turning ${name} on`,
			success: (result) =>
				result?.enabled ? `${name} is on.` : `${name} is off.`,
		}),
	)}
>
	<input name={field} type="hidden" value={id} />
	<Switch
		aria-label="Turn on {name}"
		checked={enabled}
		onCheckedChange={() => form?.requestSubmit()}
	/>
</form>
