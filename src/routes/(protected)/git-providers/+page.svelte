<script lang="ts">
	import { goto, refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import {
		GitBranch,
		Link2,
		Plus,
		RefreshCw,
		Settings,
		Unlink,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import EmptyState from "#lib/components/empty-state.svelte";
	import RepoCount from "#lib/components/git/repo-count.svelte";
	import Mark from "#lib/components/mark.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { disconnectGitProvider } from "#lib/remote/git-repos.remote.js";
	import { title } from "#lib/store/title.js";
	import { toastError } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("Git providers"));

	type Provider = (typeof data.providers)[number];

	const PUBLIC_HOSTS: Record<Provider["kind"], string> = {
		bitbucket: "bitbucket.org",
		gitea: "",
		github: "github.com",
		gitlab: "gitlab.com",
	};

	async function disconnectCallback(providerId: string) {
		await disconnectGitProvider(providerId);
		await refreshAll();
	}

	function handleDisconnect(providerId: string) {
		return toast.promise(disconnectCallback(providerId), {
			error: (error) => toastError(error, "Couldn't disconnect."),
			loading: "Disconnecting",
			success: "Disconnected.",
		});
	}

	/** The line under a provider's name: its server, or the account on it when that is the public one. */
	function detailOf(provider: Provider): string {
		const host = provider.baseUrl?.replace(/^https?:\/\//, "");
		return host || provider.account || PUBLIC_HOSTS[provider.kind];
	}

	/** Leaves for the provider's own site, to authorize this account. */
	function connect(providerId: string) {
		window.location.assign(`/api/v1/git-providers/${providerId}/connect`);
	}
</script>

{#snippet actions(provider: Provider)}
	{#if provider.enabled && !provider.account}
		<Button
			href={`/api/v1/git-providers/${provider.id}/connect`}
			variant="outline"
		>
			<Link2 class="size-4" />
			Connect
		</Button>
	{:else if provider.account || data.canWrite}
		<RowMenu label="Actions for {provider.name}">
			{#if provider.enabled}
				<DropdownMenu.Item onSelect={() => connect(provider.id)}>
					<RefreshCw class="size-4" />
					Reconnect
				</DropdownMenu.Item>
			{/if}
			{#if data.canWrite}
				<DropdownMenu.Item
					onSelect={() =>
						goto(
							resolve("/(protected)/git-providers/[providerId]/settings", {
								providerId: provider.id,
							}),
						)}
				>
					<Settings class="size-4" />
					Settings
				</DropdownMenu.Item>
			{/if}
			{#if provider.account}
				<DropdownMenu.Item
					onSelect={() => handleDisconnect(provider.id)}
					variant="destructive"
				>
					<Unlink class="size-4" />
					Disconnect
				</DropdownMenu.Item>
			{/if}
		</RowMenu>
	{/if}
{/snippet}

<div class="page">
	<PageHeader
		description="Connect an account to pick repositories instead of pasting URLs."
		title="Git providers"
	>
		{#snippet actions()}
			{#if data.canWrite}
				<Button href={resolve("git-providers/new")}>
					<Plus class="size-4" />
					Add a provider
				</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if data.providers.length === 0}
		<EmptyState
			icon={GitBranch}
			subtitle="Add one to pick a repository when you deploy from git."
			title="No git providers yet"
		/>
	{:else}
		<TableFrame label="Git providers">
			<thead>
				<tr>
					<th class="w-[38%]" scope="col">Provider</th>
					<th class="w-[20%]" scope="col">Repositories</th>
					<th class="w-[26%]" scope="col">Status</th>
					<th class="w-[16%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each data.providers as provider (provider.id)}
					<tr data-row>
						<th scope="row">
							<TableName
								detail={detailOf(provider)}
								href={resolve("/(protected)/git-providers/[providerId]", {
									providerId: provider.id,
								})}
								name={provider.name}
							>
								{#snippet mark()}
									<Mark brand={provider.kind} name={provider.name} />
								{/snippet}
							</TableName>
						</th>
						<td>
							{#if provider.account}
								<RepoCount providerId={provider.id} />
							{/if}
						</td>
						<td>
							{#if !provider.enabled}
								<State label="Disabled" tone="off" />
							{:else if provider.account}
								<State label="Connected" tone="ok" />
							{:else}
								<State label="Not connected" tone="off" />
							{/if}
						</td>
						<td class="text-right!">{@render actions(provider)}</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</div>
