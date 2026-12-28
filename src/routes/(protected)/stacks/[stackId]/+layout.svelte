<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import {
		FolderPlus,
		LayoutGrid,
		List,
		Plus,
		Upload,
		Workflow,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav, { type NavTab } from "#lib/components/tab-nav.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";

	const { data, children } = $props();
	const stack = $derived(data.stack);

	const NUMBERS = [
		"No",
		"One",
		"Two",
		"Three",
		"Four",
		"Five",
		"Six",
		"Seven",
		"Eight",
		"Nine",
		"Ten",
	];

	const description = $derived.by(() => {
		if (stack.description) {
			return stack.description;
		}
		const count = NUMBERS[data.serviceCount] ?? String(data.serviceCount);
		if (data.serviceCount === 0) {
			return "No services yet.";
		}
		return data.serviceCount === 1
			? "One service, on a network of its own."
			: `${count} services that reach each other by name.`;
	});

	const home = $derived(
		resolve("/(protected)/stacks/[stackId]", { stackId: stack.id }),
	);
	const diagram = $derived(page.url.searchParams.get("view") === "diagram");

	const tabs = $derived<(NavTab & { href: string })[]>([
		{ href: home, id: "services", label: "Services" },
		{
			href: resolve("/(protected)/stacks/[stackId]/monitoring", {
				stackId: stack.id,
			}),
			id: "monitoring",
			label: "Monitoring",
		},
		{
			href: resolve("/(protected)/stacks/[stackId]/settings", {
				stackId: stack.id,
			}),
			id: "settings",
			label: "Settings",
		},
	]);

	const activeTabId = $derived(
		tabs.find((tab) => page.route.id?.endsWith(`/${tab.id}`))?.id ?? "services",
	);
</script>

<div class="page">
	<PageHeader {description} title={stack.name}>
		{#snippet actions()}
			<RowMenu label="More actions">
				<DropdownMenu.Item
					onSelect={() => goto(diagram ? home : `${home}?view=diagram`)}
				>
					{#if diagram}
						<List class="size-4" />
						See the list
					{:else}
						<Workflow class="size-4" />
						See the diagram
					{/if}
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item
					onSelect={() => goto(`${resolve("templates")}?stackId=${stack.id}`)}
				>
					<LayoutGrid class="size-4" />
					Add from a template
				</DropdownMenu.Item>
				<DropdownMenu.Item
					onSelect={() =>
						goto(`${resolve("services/import")}?stackId=${stack.id}`)}
				>
					<Upload class="size-4" />
					Import a compose file
				</DropdownMenu.Item>
				<DropdownMenu.Item
					onSelect={() => goto(`${resolve("stacks/new")}?parentId=${stack.id}`)}
				>
					<FolderPlus class="size-4" />
					New stack inside
				</DropdownMenu.Item>
			</RowMenu>
			<Button href="{resolve('services/new')}?stackId={stack.id}"
				><Plus class="size-4" />Add a service</Button
			>
		{/snippet}
	</PageHeader>

	<TabNav active={activeTabId} {tabs}>
		{@render children()}
	</TabNav>
</div>
