<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import { title } from "#lib/store/title.js";

	const { children, data } = $props();

	onMount(() => title.set("Object storage"));

	const tabs = [
		{ href: resolve("object-storage"), id: "buckets", label: "Buckets" },
		{ href: resolve("object-storage/stores"), id: "stores", label: "Stores" },
		{
			href: resolve("object-storage/built-in"),
			id: "built-in",
			label: "Built-in store",
		},
	];

	const tabByRoute: Record<string, string> = {
		"/(protected)/object-storage": "buckets",
		"/(protected)/object-storage/built-in": "built-in",
		"/(protected)/object-storage/stores": "stores",
	};

	const active = $derived(tabByRoute[page.route.id ?? ""]);
</script>

{#if active}
	<div class="page">
		<PageHeader
			description="S3 buckets, on this server or a provider you connect."
			title="Object storage"
		>
			{#snippet actions()}
				{#if active === "stores"}
					<Button href={resolve("object-storage/stores/new")}
						><Plus class="size-4" />Connect a store</Button
					>
				{:else if active === "buckets" && data.stores.length > 0}
					<Button href={resolve("object-storage/new")}
						><Plus class="size-4" />New bucket</Button
					>
				{/if}
			{/snippet}
		</PageHeader>
		<TabNav {active} {tabs}>{@render children()}</TabNav>
	</div>
{:else}
	{@render children()}
{/if}
