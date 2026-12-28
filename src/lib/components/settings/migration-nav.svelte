<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import type { Snippet } from "svelte";

	import { mayVisit } from "#lib/auth/permissions.js";
	import SectionNav from "#lib/components/section-nav.svelte";

	import SettingsHeading from "./heading.svelte";

	const { action, description }: { action?: Snippet; description: string } =
		$props();

	const sections = $derived(
		[
			{ href: resolve("migration"), label: "Between servers" },
			{ href: resolve("settings/migrate"), label: "From another PaaS" },
		].filter((section) => mayVisit(page.data.permissions ?? {}, section.href)),
	);
</script>

<SettingsHeading {action} {description} title="Migration" />
{#if sections.length > 1}
	<SectionNav label="Migration" {sections} />
{/if}
