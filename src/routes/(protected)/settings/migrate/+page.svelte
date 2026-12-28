<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import MigrationNav from "#lib/components/settings/migration-nav.svelte";

	const sources = [
		{
			brings:
				"Applications, compose stacks and databases, with their env, ports, domains and volumes",
			href: resolve("settings/migrate/dokploy"),
			label: "Dokploy",
		},
		{
			brings:
				"Applications, one-click services and databases, with their env and ports",
			href: resolve("settings/migrate/coolify"),
			label: "Coolify",
		},
	];
</script>

<MigrationNav
	description="Copies projects from another PaaS. Nothing changes there, and nothing is deployed here until you do it."
/>

<ul class="border-border divide-border divide-y border-y" aria-label="Sources">
	{#each sources as source (source.href)}
		<li
			class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4"
		>
			<div class="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
				<span class="text-text font-semibold">{source.label}</span>
				<span class="text-text-subtle text-xs">{source.brings}</span>
			</div>
			<Button
				aria-label="Import from {source.label}"
				href={source.href}
				variant="outline">Import</Button
			>
		</li>
	{/each}
</ul>
