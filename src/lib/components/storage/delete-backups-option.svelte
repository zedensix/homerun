<script lang="ts">
	import { Checkbox } from "@zedensix/ui/checkbox";

	let {
		checked = $bindable(false),
		label,
	}: { checked?: boolean; label: string } = $props();
</script>

<label class="flex items-start gap-2 text-sm">
	<Checkbox class="mt-0.5" bind:checked />
	<span>
		{label}
		<span class="text-text-muted block text-xs">
			Every copy of them on the backup destination, in a background job. Left
			unticked, they stay listed as orphans on the destination's page.
		</span>
	</span>
</label>
