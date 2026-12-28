<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import {
		Boxes,
		BrushCleaning,
		KeyRound,
		Lock,
		Package,
		Settings,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import type { Component, Snippet } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import SectionNav from "#lib/components/section-nav.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { PackageRegistryKind } from "#lib/registry/package-registries.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";

	interface Props {
		active: PackageRegistryKind | "docker";
		children: Snippet;
	}

	const { active, children }: Props = $props();

	const TABS = [
		{ href: resolve("registry"), id: "docker", label: "Docker" },
		{ href: resolve("package-registries/npm"), id: "npm", label: "npm" },
		{ href: resolve("package-registries/pypi"), id: "pypi", label: "PyPI" },
	];

	interface Section {
		href: string;
		icon: Component<{ class?: string }>;
		label: string;
	}

	const base = $derived(
		TABS.find((tab) => tab.id === active)?.href ?? resolve("registry"),
	);

	const sections = $derived<Section[]>([
		active === "docker"
			? { href: base, icon: Boxes, label: "Images" }
			: { href: base, icon: Package, label: "How to use it" },
		{ href: `${base}/tokens`, icon: KeyRound, label: "Tokens" },
		...(active === "docker"
			? [{ href: `${base}/credentials`, icon: Lock, label: "Credentials" }]
			: []),
		{ href: `${base}/settings`, icon: Settings, label: "Settings" },
	]);

	const inSection = $derived(
		/\/(credentials|settings|tokens)/.test(page.route.id ?? ""),
	);

	let gcForm = $state<HTMLFormElement | null>(null);
</script>

<div class="page">
	<PageHeader
		description="Images and packages you pushed to this server."
		title="Registries"
	>
		{#snippet actions()}
			<RowMenu label="More actions">
				{#each sections.slice(1) as section (section.href)}
					<DropdownMenu.Item onSelect={() => goto(section.href)}>
						<section.icon class="size-4" />
						{section.label}
					</DropdownMenu.Item>
				{/each}
				{#if active === "docker"}
					<DropdownMenu.Item onSelect={() => gcForm?.requestSubmit()}>
						<BrushCleaning class="size-4" />
						Free deleted space
					</DropdownMenu.Item>
				{/if}
			</RowMenu>
			<Button href="{base}/tokens/new">
				<KeyRound class="size-4" />
				New token
			</Button>
		{/snippet}
	</PageHeader>

	<TabNav {active} tabs={TABS}>
		{#if inSection}
			<SectionNav
				label="Registry sections"
				sections={sections.map(({ href, label }) => ({ href, label }))}
			>
				{@render children()}
			</SectionNav>
		{:else}
			{@render children()}
		{/if}
	</TabNav>
</div>

<form
	class="hidden"
	action="{resolve('registry')}?/collectGarbage"
	method="POST"
	bind:this={gcForm}
	{@attach enhanced(
		queuedJobToast({
			error: "Couldn't free the space.",
			loading: "Queueing the cleanup",
			success: "Freeing the space of deleted tags in the background.",
		}),
	)}
></form>
