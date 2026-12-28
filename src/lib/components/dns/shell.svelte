<script lang="ts">
	import { resolve } from "$app/paths";
	import {
		ArrowRightLeft,
		KeyRound,
		Plus,
		Server,
		Settings,
		Waypoints,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import type { Snippet } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		children: Snippet;
		/** The domain on screen, null when there is none yet. */
		current: { connectionId: string | null; id: string; name: string } | null;
		domains: { id: string; name: string }[];
	}

	const { children, current, domains }: Props = $props();

	const tabs = $derived(
		domains.map((domain) => ({
			href: resolve("/(protected)/dns/domains/[domainId]", {
				domainId: domain.id,
			}),
			id: domain.id,
			label: domain.name,
		})),
	);

	const elsewhere = [
		{ href: resolve("dns/domains/new"), icon: Plus, label: "Add a domain" },
		{ href: resolve("dns/providers"), icon: KeyRound, label: "DNS providers" },
		{ href: resolve("dns/pangolin"), icon: Waypoints, label: "Pangolin" },
		{
			href: resolve("dns/edge"),
			icon: ArrowRightLeft,
			label: "Move off Pangolin",
		},
	];

	let pointForm = $state<HTMLFormElement>();
</script>

<div class="page">
	<PageHeader
		description="Records for your services are created for you."
		title="DNS"
	>
		{#snippet actions()}
			<RowMenu label="More DNS actions">
				{#if current}
					<DropdownMenu.Item>
						{#snippet child({ props })}
							<a
								{...props}
								href={resolve("/(protected)/dns/domains/[domainId]/settings", {
									domainId: current.id,
								})}><Settings class="size-4" />Domain settings</a
							>
						{/snippet}
					</DropdownMenu.Item>
					{#if current.connectionId}
						<DropdownMenu.Item onSelect={() => pointForm?.requestSubmit()}>
							<Server class="size-4" />Point at this server
						</DropdownMenu.Item>
					{/if}
					<DropdownMenu.Separator />
				{/if}
				{#each elsewhere as { href, icon: Icon, label } (href)}
					<DropdownMenu.Item>
						{#snippet child({ props })}
							<a {...props} {href}><Icon class="size-4" />{label}</a>
						{/snippet}
					</DropdownMenu.Item>
				{/each}
			</RowMenu>
			{#if current?.connectionId}
				<Button
					href={resolve("/(protected)/dns/domains/[domainId]/record", {
						domainId: current.id,
					})}><Plus class="size-4" />New record</Button
				>
			{:else}
				<Button href={resolve("dns/domains/new")}
					><Plus class="size-4" />Add a domain</Button
				>
			{/if}
		{/snippet}
	</PageHeader>

	{#if tabs.length > 0}
		<TabNav active={current?.id ?? ""} {tabs}>{@render children()}</TabNav>
	{:else}
		{@render children()}
	{/if}
</div>

{#if current?.connectionId}
	<form
		bind:this={pointForm}
		class="hidden"
		action="?/pointAtServer"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't point the domain at the server.",
				loading: "Creating the records",
				success: (result) =>
					typeof result?.pointed === "string" ? result.pointed : "Done.",
			}),
		)}
	></form>
{/if}
