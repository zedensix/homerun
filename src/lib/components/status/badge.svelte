<script lang="ts">
	import State from "#lib/components/status/state.svelte";
	import type { ContainerStatus, RevisionHealth } from "#lib/types.js";
	import { serviceState } from "#lib/ui/state.js";

	interface Props {
		class?: string;
		/** The running revision's health: refines a `running` badge into checking or unhealthy. */
		health?: RevisionHealth | null;
		status: ContainerStatus;
	}

	const { class: className = "", health = null, status }: Props = $props();

	const state = $derived(serviceState(status, health));
</script>

<State class={className} label={state.label} tone={state.tone} />
