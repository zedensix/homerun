<script lang="ts">
	import MachineTerminal from "#lib/components/terminal/machine.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	$effect(() => {
		title.set(`Terminal · ${data.machine.name}`);
	});
</script>

{#key data.machine.id}<MachineTerminal machine={data.machine} />{/key}
