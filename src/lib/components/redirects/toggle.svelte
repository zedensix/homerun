<script lang="ts">
	import { Switch } from "@zedensix/ui/switch";

	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		redirect: { enabled: boolean; id: string; source: string };
	}

	const { redirect }: Props = $props();

	let form = $state<HTMLFormElement>();
</script>

<form
	bind:this={form}
	class="relative z-10 flex w-fit"
	action="?/toggle"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: `Couldn't change ${redirect.source}.`,
			loading: redirect.enabled
				? `Turning ${redirect.source} off`
				: `Turning ${redirect.source} on`,
			success: (result) =>
				result?.enabled ? "Redirect turned on." : "Redirect turned off.",
		}),
	)}
>
	<input name="redirectId" type="hidden" value={redirect.id} />
	<Switch
		aria-label="Turn on {redirect.source}"
		checked={redirect.enabled}
		onCheckedChange={() => form?.requestSubmit()}
	/>
</form>
