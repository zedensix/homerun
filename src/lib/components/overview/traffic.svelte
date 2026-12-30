<script lang="ts">
	import { resolve } from "$app/paths";

	import LastDay from "#lib/components/monitoring/last-day.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import type { MonitoringSummary } from "#lib/services/monitoring.service.js";

	interface Props {
		/** The last day's monitoring couldn't be loaded. */
		failed: boolean;
		/** The last day's monitoring, unset while it loads. */
		monitoring: MonitoringSummary | undefined;
	}

	const { failed, monitoring }: Props = $props();
</script>

<div class="min-w-0" data-slot="traffic">
	{#if monitoring}
		<LastDay
			href={resolve("monitoring")}
			{monitoring}
			show={["requests", "response", "errors"]}
		/>
	{:else if failed}
		<p class="text-text-muted">Couldn't load the last day's requests.</p>
	{:else}
		<div class="flex flex-col gap-4">
			<Skeleton class="h-24 w-full" />
			<Skeleton class="h-57 w-full" />
		</div>
	{/if}
</div>
