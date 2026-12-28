<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Archive } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, children } = $props();
	const vol = $derived(data.volume);
	const params = $derived({ volumeId: vol.id });

	let backingUp = $state(false);

	const tabs = $derived([
		{
			href: resolve("/(protected)/storage/[volumeId]", params),
			id: "overview",
			label: "Backups",
		},
		{
			href: resolve("/(protected)/storage/[volumeId]/files", params),
			id: "files",
			label: "Files",
		},
	]);

	const activeTabId = $derived(
		tabs.findLast((tab) => page.url.pathname.startsWith(tab.href))?.id ?? "",
	);
</script>

<div class="page">
	<PageHeader
		description="{vol.kind === 'bind'
			? 'Host path'
			: 'Docker volume'} {vol.source}{vol.disk ? `, on ${vol.disk}` : ''}"
		title={vol.name}
	>
		{#snippet actions()}
			{#if activeTabId === "overview" && vol.s3DestinationId}
				<form
					action="{resolve(
						'/(protected)/storage/[volumeId]',
						params,
					)}?/backupNow"
					method="POST"
					{@attach enhanced(
						enhanceToast({
							error: "Couldn't queue the backup.",
							loading: "Queueing the backup",
							onSettled: () => {
								backingUp = false;
							},
							onStart: () => {
								backingUp = true;
							},
							success: "Backup queued. It shows up under Runs once it starts.",
						}),
					)}
				>
					<Button disabled={backingUp} type="submit" variant="outline"
						><Archive class="size-4" />Back up now</Button
					>
				</form>
			{/if}
		{/snippet}
	</PageHeader>

	<TabNav active={activeTabId} {tabs}>{@render children()}</TabNav>
</div>
