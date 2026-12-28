<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";
	import { tick } from "svelte";

	import AsyncBlock from "#lib/components/async-block.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import SettingsShell from "#lib/components/settings/shell.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import {
		getCleanupPreview,
		getMirrorUsage,
		getOrphanStackNetworks,
	} from "#lib/remote/docker-infra.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";

	import {
		type CleanupAction,
		confirmCopy,
		formatBytes,
		sumSize,
	} from "./cleanup";
	import CleanupRow from "./cleanup-row.svelte";

	const cleanup = getCleanupPreview();
	const orphans = getOrphanStackNetworks();
	const mirror = getMirrorUsage();

	let picked = $state<CleanupAction>("pruneSystem");
	let pendingAction = $state<CleanupAction | null>(null);
	let confirmOpen = $state(false);
	let includeTagged = $state(false);
	let form = $state<HTMLFormElement>();

	const orphanCount = $derived(orphans.current?.length ?? 0);
	const mirrorState = $derived.by(() => {
		if (mirror.error) {
			return "Unknown";
		}
		if (!mirror.current) {
			return "";
		}
		if (!mirror.current.running) {
			return "Not running";
		}
		return mirror.current.sizeBytes === null
			? "Unknown size"
			: formatBytes(mirror.current.sizeBytes);
	});

	function request(action: CleanupAction) {
		picked = action;
		confirmOpen = true;
	}

	async function submit() {
		await tick();
		form?.requestSubmit();
	}

	/** "3 unused", or "Nothing" when there is nothing to remove. */
	function unused(count: number, noun = "unused"): string {
		return count === 0 ? "Nothing" : `${count} ${noun}`;
	}
</script>

<SettingsShell>
	<SettingsHeading
		description="Frees disk on this server, whatever made it, not only what Homerun runs."
		title="Cleanup"
	>
		{#snippet action()}
			<Button
				disabled={pendingAction !== null}
				onclick={() => request("pruneSystem")}
			>
				{#if pendingAction === "pruneSystem"}<Spinner />{/if}
				Clean up now
			</Button>
		{/snippet}
	</SettingsHeading>

	<form
		action="?/{picked}"
		bind:this={form}
		class="hidden"
		method="POST"
		{@attach enhanced((input) => {
			const action = picked;
			return queuedJobToast({
				error: "Couldn't start the cleanup.",
				loading: "Queueing the cleanup",
				onComplete: () =>
					Promise.all([orphans.refresh(), mirror.refresh()]).then(
						() => undefined,
					),
				onSettled: () => {
					pendingAction = null;
				},
				onStart: () => {
					pendingAction = action;
				},
				success:
					"The cleanup is running in the background. Its page says what it reclaimed.",
			})(input);
		})}
	>
		{#if picked === "pruneImages" && includeTagged}
			<input name="all" type="hidden" value="on" />
		{/if}
	</form>

	<AsyncBlock
		errorTitle="Couldn't read the Docker daemon's disk usage."
		query={cleanup}
	>
		{#snippet pending()}
			<div class="flex flex-col gap-3">
				{#each [0, 1, 2, 3, 4, 5] as row (row)}
					<Skeleton class="h-12" />
				{/each}
			</div>
		{/snippet}
		{#snippet children(preview)}
			{const shared = $derived({
				disabled: pendingAction !== null,
				onRequest: request,
			})}
			<TableFrame label="What can be cleaned up" minWidth="32rem">
				<thead>
					<tr>
						<th class="w-[44%]">What</th>
						<th class="w-[18%]">On disk</th>
						<th class="w-[20%]">Can go</th>
						<th class="w-[18%]"><span class="sr-only">Actions</span></th>
					</tr>
				</thead>
				<tbody>
					<CleanupRow
						{...shared}
						action="pruneImages"
						frees={formatBytes(sumSize(preview.images.items))}
						items={preview.images.items}
						name="Images"
						pending={pendingAction === "pruneImages"}
						total={String(preview.images.totalCount)}
					/>
					<CleanupRow
						{...shared}
						action="pruneContainers"
						frees={unused(preview.containers.items.length, "stopped")}
						items={preview.containers.items}
						name="Containers"
						pending={pendingAction === "pruneContainers"}
						total={String(preview.containers.totalCount)}
					/>
					<CleanupRow
						{...shared}
						action="pruneBuildCache"
						frees={unused(preview.buildCache.items.length)}
						items={preview.buildCache.items}
						name="Build cache"
						pending={pendingAction === "pruneBuildCache"}
						total={formatBytes(preview.buildCache.totalSizeBytes ?? 0)}
					/>
					<CleanupRow
						{...shared}
						action="pruneNetworks"
						frees={unused(preview.networks.items.length)}
						items={preview.networks.items}
						name="Networks"
						pending={pendingAction === "pruneNetworks"}
						total={String(preview.networks.totalCount)}
					/>
					<CleanupRow
						{...shared}
						action="reclaimStackNetworks"
						detail="Left behind by deleted stacks"
						frees={unused(
							orphans.current?.filter(
								(orphan) => orphan.containersAttached === 0,
							).length ?? 0,
						)}
						items={(orphans.current ?? []).map((orphan) => ({
							detail:
								orphan.containersAttached > 0
									? `${orphan.containersAttached} attached, kept`
									: "Unused",
							id: orphan.id,
							label: orphan.name,
						}))}
						name="Stack networks"
						pending={pendingAction === "reclaimStackNetworks"}
						total={String(orphanCount)}
					/>
					<CleanupRow
						{...shared}
						action="pruneMirror"
						detail="Scanned images. Cleaned every night, each service's last ones stay"
						disabled={shared.disabled || !mirror.current?.running}
						frees={mirror.current?.collecting ? "Cleaning up" : ""}
						name="Image mirror"
						pending={pendingAction === "pruneMirror"}
						total={mirrorState}
					/>
					<CleanupRow
						{...shared}
						action="pruneVolumes"
						detail="Deletes data for good. Never part of “Clean up now”, and a service's volumes are kept"
						frees={unused(preview.volumes.items.length)}
						items={preview.volumes.items}
						name="Volumes"
						pending={pendingAction === "pruneVolumes"}
						total={String(preview.volumes.totalCount)}
					/>
				</tbody>
			</TableFrame>
		{/snippet}
	</AsyncBlock>
</SettingsShell>

<ConfirmDialog
	bind:open={confirmOpen}
	confirmLabel={confirmCopy[picked].confirmLabel}
	description={confirmCopy[picked].description}
	onConfirm={submit}
	title={confirmCopy[picked].title}
>
	{#if picked === "pruneImages"}
		<SettingsToggle
			hint="Not only the ones without a tag"
			id="includeTagged"
			label="Include tagged images nothing uses"
			bind:checked={includeTagged}
		/>
	{/if}
</ConfirmDialog>
