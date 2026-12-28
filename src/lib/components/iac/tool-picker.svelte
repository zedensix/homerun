<script lang="ts">
	import Segmented from "#lib/components/segmented.svelte";
	import { IAC_TOOL_INFO, IAC_TOOLS, type IacTool } from "#lib/iac/tools.js";

	interface Props {
		/** Replaces the tool's own description under the switch. */
		hint?: string;
		name: string;
		value: IacTool;
	}

	let { hint, name, value = $bindable() }: Props = $props();
</script>

<div class="flex flex-col items-start gap-1.5">
	<input {name} type="hidden" {value} />
	<span class="text-text font-semibold">Tool</span>
	<Segmented
		active={value}
		label="Tool"
		onSelect={(id) => {
			value = id as IacTool;
		}}
		segments={IAC_TOOLS.map((tool) => ({
			id: tool,
			label: IAC_TOOL_INFO[tool].label,
		}))}
	/>
	<p class="text-text-subtle text-xs">
		{hint ?? IAC_TOOL_INFO[value].description}
	</p>
</div>
