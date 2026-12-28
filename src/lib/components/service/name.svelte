<script lang="ts">
	import { resolve } from "$app/paths";

	import Mark from "#lib/components/mark.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { serviceBrand } from "#lib/service/engine.js";

	interface Props {
		canary?: boolean;
		service: {
			domain?: string | null;
			icon: string | null;
			id: string;
			image: string;
			name: string;
		};
	}

	const { canary = false, service }: Props = $props();
</script>

<TableName href="{resolve('services')}/{service.id}" name={service.name}>
	{#snippet mark()}
		<Mark
			brand={serviceBrand(service)}
			icon={service.icon}
			name={service.name}
		/>
	{/snippet}
	{#snippet detail()}
		{service.domain ?? "Internal only"}
		{#if canary}
			<span class="text-warn ml-1.5 font-semibold">Canary running</span>
		{/if}
	{/snippet}
</TableName>
