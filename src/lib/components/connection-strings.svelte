<script lang="ts">
	import CommandStrip from "#lib/components/command-strip.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import {
		buildLinkUrl,
		detectLinkEngine,
		type LinkTargetService,
	} from "#lib/service/link.js";

	const { service }: { service: LinkTargetService } = $props();

	const engine = $derived(detectLinkEngine(service.image));

	const rows = $derived.by(() => {
		if (engine.id === "generic") {
			return [];
		}
		const entries = [
			{ label: "Connection URL", value: buildLinkUrl(engine, service, "url") },
		];
		if (engine.id === "postgres") {
			entries.push({
				label: "postgresql://",
				value: buildLinkUrl(engine, service, "postgresql"),
			});
		}
		if (engine.supportsJdbc) {
			entries.push({
				label: "JDBC URL",
				value: buildLinkUrl(engine, service, "jdbc"),
			});
		}
		return entries;
	});
</script>

{#if rows.length > 0}
	<PageSection
		class="gap-3"
		description="From another service in the same stack."
		title="Connect to {engine.label}"
	>
		<div class="flex flex-col gap-2">
			{#each rows as row (row.label)}
				<CommandStrip label={row.label} value={row.value} />
			{/each}
		</div>
	</PageSection>
{/if}
