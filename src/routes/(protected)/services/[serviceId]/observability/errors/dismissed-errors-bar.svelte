<script lang="ts">
	import { resolve } from "$app/paths";

	import type { ErrorDismissal } from "#lib/server/errors/dismissal.js";

	const {
		dismissal,
		serviceId,
	}: { dismissal: ErrorDismissal; serviceId: string } = $props();

	const dismissedBy = $derived(dismissal.dismissedBy);
</script>

{#if dismissal.dismissedCount > 0}
	<p class="text-text-muted">
		{dismissal.dismissedCount}
		{dismissal.dismissedCount === 1 ? "earlier error is" : "earlier errors are"}
		{dismissal.showDismissed ? "shown" : "hidden"}, cleared
		{#if dismissedBy}
			by
			<a
				class="text-text font-semibold hover:underline"
				href={resolve(
					"/(protected)/services/[serviceId]/environments/revisions/[revisionId]",
					{ revisionId: dismissedBy.id, serviceId },
				)}
				>{dismissedBy.gitCommit?.slice(0, 7) ??
					dismissedBy.imageRef ??
					"a later deploy"}</a
			>.
		{:else}
			by hand.
		{/if}
		<a
			class="text-accent font-semibold hover:underline"
			href="?dismissed={dismissal.showDismissed ? '0' : '1'}"
			>{dismissal.showDismissed ? "Hide" : "Show"}</a
		>
	</p>
{/if}
