<script lang="ts">
	import { Ghost, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import AsyncBlock from "#lib/components/async-block.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import { getOrphanBackups } from "#lib/remote/backups.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { destinationId }: { destinationId: string } = $props();

	let looking = $state(false);
	const orphans = $derived(looking ? getOrphanBackups(destinationId) : null);

	let pending = $state<string[]>([]);
	let queued = $state<string[]>([]);
	let confirmOpen = $state(false);
	let deleting = $state(false);
	let form = $state<HTMLFormElement | null>(null);

	function requestDelete(paths: string[]) {
		pending = paths;
		confirmOpen = true;
	}
</script>

<PageSection
	description="Left behind by volumes deleted without their backups. Nothing cleans them up."
	title="Orphaned backups"
>
	<div>
		{#if !orphans}
			<Button onclick={() => (looking = true)} variant="outline">
				<Ghost class="size-4" />
				Look for orphaned backups
			</Button>
		{:else}
			<AsyncBlock errorTitle="Couldn't list this destination." query={orphans}>
				{#snippet pending()}
					<Skeleton class="h-10 w-full" />
				{/snippet}
				{#snippet children(repositories)}
					{const waiting = $derived(
						repositories.filter(
							(repository) => !queued.includes(repository.path),
						),
					)}
					{#if repositories.length === 0}
						<p class="text-text-muted">
							None: every backup here belongs to a volume that still exists.
						</p>
					{:else}
						<ul class="border-border divide-border divide-y border-y">
							{#each repositories as repository (repository.path)}
								<li class="flex items-center justify-between gap-3 py-2">
									<span class="text-text min-w-0 truncate font-mono text-xs">
										{repository.path}
									</span>
									{#if queued.includes(repository.path)}
										<span class="text-text-muted shrink-0 text-xs">
											Deletion queued
										</span>
									{:else}
										<Button
											class="shrink-0 text-bad"
											disabled={deleting}
											onclick={() => requestDelete([repository.path])}
											size="sm"
											variant="ghost"
										>
											<Trash2 class="size-3.5" />
											Delete
										</Button>
									{/if}
								</li>
							{/each}
						</ul>
						{#if waiting.length > 1}
							<Button
								class="mt-3"
								disabled={deleting}
								onclick={() =>
									requestDelete(waiting.map((repository) => repository.path))}
								size="sm"
								variant="destructive"
							>
								<Trash2 class="size-3.5" />
								Delete all {waiting.length}
							</Button>
						{/if}
					{/if}
				{/snippet}
			</AsyncBlock>
		{/if}
		<form
			class="hidden"
			action="?/deleteOrphans"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't queue the deletion.",
					loading: "Queueing the deletion",
					onSettled: () => {
						deleting = false;
					},
					onStart: () => {
						deleting = true;
					},
					onSuccess: (result) => {
						queued = [
							...queued,
							...((result as { queued?: string[] } | undefined)?.queued ?? []),
						];
					},
					success: "Deletion queued: follow it in the job queue.",
				}),
			)}
			bind:this={form}
		>
			{#each pending as path (path)}
				<input name="path" type="hidden" value={path} />
			{/each}
		</form>
	</div>
</PageSection>

<ConfirmDialog
	bind:open={confirmOpen}
	confirmLabel="Delete"
	description={pending.length === 1
		? `Delete ${pending[0]} and every snapshot in it? There's no getting them back.`
		: `Delete these ${pending.length} repositories and every snapshot in them? There's no getting them back.`}
	onConfirm={() => form?.requestSubmit()}
	title="Delete orphaned backups"
/>
