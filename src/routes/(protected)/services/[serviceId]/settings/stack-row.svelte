<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";

	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		stackId: string | null;
		stacks: { id: string; name: string }[];
	}

	const { stackId: currentStackId, stacks }: Props = $props();

	let stackId = $derived(currentStackId ?? "");
	const stackLabel = $derived(
		stacks.find((p) => p.id === stackId)?.name ?? "Ungrouped",
	);
</script>

<SettingRow hint="Move it into another stack, or on its own." label="Stack">
	<form
		action="?/moveStack"
		class="flex w-full items-center gap-2 sm:w-80"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't move the service.",
				loading: "Moving the service",
				success: "Moved.",
			}),
		)}
	>
		<SelectRoot name="stackId" type="single" bind:value={stackId}>
			<SelectTrigger class="w-full" aria-label="Stack">
				{stackLabel}
			</SelectTrigger>
			<SelectContent>
				<SelectItem label="Ungrouped" value="" />
				{#each stacks as stack (stack.id)}
					<SelectItem label={stack.name} value={stack.id} />
				{/each}
			</SelectContent>
		</SelectRoot>
		<Button class="shrink-0" type="submit" variant="outline">Move</Button>
	</form>
</SettingRow>
