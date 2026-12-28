<script lang="ts">
	import type { VolumeSizeRow } from "#lib/remote/volume-sizes.remote.js";
	import { formatBytes } from "#lib/ui/formatting.js";

	interface Props {
		/** Undefined while the size is still being measured. */
		size: VolumeSizeRow | undefined;
	}

	const { size }: Props = $props();
</script>

{#if size === undefined}
	<span class="text-text-subtle">Measuring</span>
{:else if size.bytes === null}
	<span class="text-text-subtle" title={size.error ?? undefined}>Unknown</span>
{:else}
	<span
		class="whitespace-nowrap"
		title="Measured on disk, refreshed every ten minutes"
		>{formatBytes(size.bytes)}</span
	>
{/if}
