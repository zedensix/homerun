<script lang="ts">
	import { resolve } from "$app/paths";
	import {
		Activity,
		ArrowUpRight,
		Globe,
		Link,
		Plus,
		Send,
		Settings,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import HistoryTable from "#lib/components/status/history-table.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { publicAddress } from "#lib/status/address.js";
	import { title } from "#lib/store/title.js";
	import { Streamed } from "#lib/ui/streamed.svelte.js";

	const { data } = $props();

	onMount(() => title.set("Status pages"));

	const histories = new Streamed(
		() => "status-page-histories",
		() => data.histories,
	);

	let everyService = $state(false);
</script>

<div class="page">
	<PageHeader
		description="Public pages that show what is up."
		title="Status pages"
	>
		{#snippet actions()}
			<RowMenu label="More actions">
				<DropdownMenu.Item
					onSelect={() => {
						everyService = !everyService;
					}}
				>
					<Activity class="size-4" />
					{everyService ? "Hide every service" : "Show every service"}
				</DropdownMenu.Item>
				<DropdownMenu.Item>
					{#snippet child({ props })}
						<a {...props} href={resolve("notifications/settings/channels")}>
							<Send class="size-4" />
							Notification channels
						</a>
					{/snippet}
				</DropdownMenu.Item>
			</RowMenu>
			<Button href={resolve("status-pages/new")}
				><Plus class="size-4" />New status page</Button
			>
		{/snippet}
	</PageHeader>

	{#if data.pages.length === 0}
		<EmptyState
			icon={Globe}
			subtitle="A status page shows whether your services are up, at one public address."
			title="No status pages yet"
		/>
	{/if}

	{#each data.pages as page (page.id)}
		{const href = $derived(
			resolve("/(protected)/status-pages/[statusPageId]", {
				statusPageId: page.id,
			}),
		)}
		{const address = $derived(publicAddress(page, data.dashboardOrigin))}
		<section class="flex min-w-0 flex-col gap-3">
			<div class="flex items-center gap-3">
				<div
					class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-0.5"
				>
					<h2 class="section-title min-w-0">
						<a class="hover:underline" {href}>{page.name}</a>
					</h2>
					{#if page.isPublic}
						<a
							class="text-accent inline-flex min-w-0 items-center gap-1 font-semibold hover:underline"
							href={address.url}
							rel="noopener noreferrer"
							target="_blank"
						>
							<span class="truncate">{address.label}</span>
							<ArrowUpRight class="size-3.5 shrink-0" />
						</a>
					{:else}
						<span class="text-text-subtle">Not published</span>
					{/if}
				</div>
				<RowMenu label="Actions for {page.name}">
					<DropdownMenu.Item>
						{#snippet child({ props })}
							<a {...props} {href}><Settings class="size-4" />Settings</a>
						{/snippet}
					</DropdownMenu.Item>
					{#if page.isPublic}
						<DropdownMenu.Item
							onSelect={async () => {
								await navigator.clipboard.writeText(address.url);
								toast.success("Copied the page's link.");
							}}
						>
							<Link class="size-4" />
							Copy link
						</DropdownMenu.Item>
					{/if}
				</RowMenu>
			</div>
			<HistoryTable
				failed={histories.failed}
				histories={histories.current}
				label={page.name}
				services={page.services}
			/>
		</section>
	{/each}

	{#if everyService}
		<PageSection class="gap-3" title="Every service">
			<HistoryTable
				failed={histories.failed}
				histories={histories.current}
				label="Every service"
				services={data.services}
			/>
		</PageSection>
	{/if}
</div>
