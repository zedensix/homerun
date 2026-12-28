<script lang="ts">
	import { onMount } from "svelte";

	import { title } from "#lib/store/title.js";

	const { children } = $props();

	onMount(() => title.set("DNS"));
</script>

{@render children()}
