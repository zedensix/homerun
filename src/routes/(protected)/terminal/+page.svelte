<script lang="ts">
	import { onMount } from "svelte";

	import MachineTerminal from "#lib/components/terminal/machine.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();
	const machine = $derived(data.machines[0]);

	onMount(() => title.set("Terminal"));
</script>

{#if machine}<MachineTerminal {machine} />{/if}
