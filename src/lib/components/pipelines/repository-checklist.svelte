<script lang="ts">
	import { Check, Search } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import { Input } from "@zedensix/ui/input";
	import { Label } from "@zedensix/ui/label";
	import * as Select from "@zedensix/ui/select";
	import { Spinner } from "@zedensix/ui/spinner";
	import { untrack } from "svelte";

	import { GIT_PROVIDER_KIND_LABELS } from "#lib/git/provider-kinds.js";
	import { listProviderRepos } from "#lib/remote/git-repos.remote.js";
	import type { GitProviderKind } from "#lib/server/db/schema.js";
	import type { GitRepo } from "#lib/services/git/provider.service.js";

	interface ConnectedGitProvider {
		id: string;
		kind: GitProviderKind;
		name: string;
		providerUsername: string;
	}

	interface Props {
		pending: boolean;
		providers: ConnectedGitProvider[];
		watched: string[];
	}

	const { pending, providers, watched }: Props = $props();

	let providerId = $state(untrack(() => providers[0]?.id ?? ""));
	let filter = $state("");
	let selected = $state<string[]>([]);
	let reposPromise = $state<Promise<GitRepo[]> | null>(null);

	$effect(() => {
		const id = providerId;
		selected = [];
		reposPromise = id ? listProviderRepos(id) : null;
	});

	const watchedHere = $derived(
		new Set(
			watched
				.filter((key) => key.startsWith(`${providerId}:`))
				.map((key) => key.slice(providerId.length + 1)),
		),
	);

	function label(provider: ConnectedGitProvider): string {
		return `${GIT_PROVIDER_KIND_LABELS[provider.kind]}, ${provider.name} (${provider.providerUsername})`;
	}

	function matching(repos: GitRepo[]): GitRepo[] {
		const needle = filter.trim().toLowerCase();
		return needle
			? repos.filter((repo) => repo.fullName.toLowerCase().includes(needle))
			: repos;
	}

	function toggle(fullName: string, checked: boolean) {
		selected = checked
			? [...selected, fullName]
			: selected.filter((name) => name !== fullName);
	}
</script>

<input name="providerId" type="hidden" value={providerId} />

<div class="flex flex-col items-start gap-6">
	{#if providers.length > 1}
		<div>
			<p class="text-text mb-1.5 font-semibold">Provider</p>
			<Select.Root type="single" bind:value={providerId}>
				<Select.Trigger class="w-full sm:w-auto">
					{label(
						providers.find((provider) => provider.id === providerId) ??
							providers[0],
					)}
				</Select.Trigger>
				<Select.Content>
					{#each providers as provider (provider.id)}
						<Select.Item label={label(provider)} value={provider.id} />
					{/each}
				</Select.Content>
			</Select.Root>
		</div>
	{/if}

	{#if reposPromise}
		{#await reposPromise}
			<p class="text-text-muted flex items-center gap-2 text-sm">
				<Spinner />
				Listing repositories…
			</p>
		{:then repos}
			{#if repos.length === 0}
				<p class="text-text-muted text-sm">
					No repositories on this connection.
				</p>
			{:else}
				<div class="relative w-full max-w-70">
					<Search
						class="text-text-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
					/>
					<Input
						class="pl-9"
						aria-label="Filter repositories"
						placeholder="Filter {repos.length} repositories"
						type="search"
						bind:value={filter}
					/>
				</div>
				<ul class="border-border max-h-[60vh] w-full overflow-y-auto border-t">
					{#each matching(repos) as repo (repo.fullName)}
						{const already = $derived(watchedHere.has(repo.fullName))}
						<li class="border-border border-b">
							<Label
								class="flex min-h-12 items-center gap-3 text-sm {already
									? 'opacity-60'
									: ''}"
							>
								<Checkbox
									checked={already || selected.includes(repo.fullName)}
									disabled={already}
									name="repos"
									onCheckedChange={(checked) => toggle(repo.fullName, checked)}
									value={JSON.stringify({
										defaultBranch: repo.defaultBranch,
										fullName: repo.fullName,
									})}
								/>
								<span class="text-text min-w-0 flex-1 truncate font-semibold"
									>{repo.fullName}</span
								>
								<span class="text-text-subtle shrink-0 text-xs font-normal">
									{already
										? "Already watched"
										: repo.private
											? "Private"
											: "Public"}
								</span>
							</Label>
						</li>
					{:else}
						<li class="text-text-muted py-4">No repository matches.</li>
					{/each}
				</ul>
			{/if}
		{:catch err}
			<p class="text-warn">
				{err?.body?.message ??
					"Couldn't list the repositories on that provider."}
			</p>
		{/await}
	{/if}

	<Button disabled={pending || selected.length === 0} type="submit">
		{#if pending}
			<Spinner />
		{:else}
			<Check class="size-4" />
		{/if}
		{selected.length > 1 ? `Watch ${selected.length} repositories` : "Watch"}
	</Button>
</div>
