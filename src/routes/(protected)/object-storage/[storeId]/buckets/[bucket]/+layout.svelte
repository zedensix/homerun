<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";

	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";

	const { children, data } = $props();

	const params = $derived({
		bucket: page.params.bucket ?? "",
		storeId: page.params.storeId ?? "",
	});
	const store = $derived(
		data.stores.find((candidate) => candidate.id === params.storeId),
	);
	const tabs = $derived([
		{
			href: resolve(
				"/(protected)/object-storage/[storeId]/buckets/[bucket]",
				params,
			),
			id: "settings",
			label: "Settings",
		},
		{
			href: resolve(
				"/(protected)/object-storage/[storeId]/buckets/[bucket]/files",
				params,
			),
			id: "files",
			label: "Files",
		},
	]);
</script>

<div class="page">
	<PageHeader
		description={store ? `On ${store.name}` : undefined}
		title={params.bucket}
	/>
	<TabNav
		active={page.route.id?.endsWith("/files") ? "files" : "settings"}
		{tabs}>{@render children()}</TabNav
	>
</div>
