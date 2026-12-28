<script lang="ts">
	import { resolve } from "$app/paths";
	import { Bug } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";

	import ErrorViews from "./error-views.svelte";
	import TrackingToggle from "./tracking-toggle.svelte";

	interface Props {
		/** The service this one is a copy of: errors are reported there. */
		parentId: string | null;
		serviceId: string;
	}

	const { parentId, serviceId }: Props = $props();
</script>

<div class="flex flex-col gap-5">
	<EntityToolbar searchable={false}>
		{#snippet trailing()}<ErrorViews {serviceId} />{/snippet}
	</EntityToolbar>
	{#if parentId}
		<EmptyState
			icon={Bug}
			subtitle="Previews and canaries report under their own environment there."
			title="Errors are on the main service"
		>
			<Button
				href={resolve(
					"/(protected)/services/[serviceId]/observability/errors",
					{ serviceId: parentId },
				)}
				variant="outline">Open its errors</Button
			>
		</EmptyState>
	{:else}
		<EmptyState
			icon={Bug}
			subtitle="Point any Sentry SDK at Homerun and see what breaks, grouped, with stack traces."
			title="Error tracking is off"
		>
			<TrackingToggle enabled={false} {serviceId} />
		</EmptyState>
	{/if}
</div>
