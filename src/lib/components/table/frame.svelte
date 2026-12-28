<script lang="ts">
	import type { Snippet } from "svelte";

	import { cellLabels } from "#lib/ui/cell-labels.js";

	interface Props {
		children: Snippet;
		class?: string;
		label: string;
		/** The width under which the table scrolls sideways instead of squeezing. */
		minWidth?: string;
	}

	const {
		children,
		class: className = "",
		label,
		minWidth = "42.5rem",
	}: Props = $props();
</script>

<div
	class="relative md:-mx-3 md:overflow-x-auto md:px-3 {className}"
	data-slot="table-frame"
	style:--table-min={minWidth}
>
	<table
		class="data-table md:min-w-(--table-min)"
		aria-label={label}
		{@attach cellLabels}
	>
		{@render children()}
	</table>
</div>
