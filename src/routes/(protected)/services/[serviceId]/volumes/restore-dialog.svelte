<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";

	import {
		RESTORE_MODES,
		type RestoreMode,
	} from "#lib/backup/restore-modes.js";
	import CheckBox from "#lib/components/check-box.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import { getVolumeBackups } from "#lib/remote/backups.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatBytes } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		open: boolean;
		volume: {
			id: string;
			kind: string;
			name: string;
		};
	}

	let { open = $bindable(), volume }: Props = $props();

	let confirming = $state(false);
	let key = $state("");
	let label = $state("");
	let mode = $state<RestoreMode>("backupFirst");
	let wipe = $state(false);
	let stopServices = $state(true);
	let form = $state<HTMLFormElement | undefined>();

	const backups = $derived(open ? getVolumeBackups(volume.id) : null);
	const isHostPath = $derived(volume.kind !== "volume");
	const description = $derived(
		mode === "revision"
			? `${label} is restored into a new volume and the service is redeployed with it. ${volume.name} itself isn't touched.`
			: `This overwrites the current data in ${volume.name} with ${label}${mode === "backupFirst" ? ", once a backup of the current data succeeded" : ""}.`,
	);

	/** Opens the restore confirmation for one backup. */
	function requestRestore(backup: { key: string; label: string }) {
		key = backup.key;
		label = backup.label;
		open = false;
		if (isHostPath && mode === "revision") {
			mode = "backupFirst";
		}
		confirming = true;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[85dvh] overflow-y-auto">
		<Dialog.Header>
			<Dialog.Title>Backups of {volume.name}</Dialog.Title>
			<Dialog.Description>Pick the one to restore.</Dialog.Description>
		</Dialog.Header>
		{#if !backups || (!backups.current && !backups.error)}
			<div class="space-y-2">
				<Skeleton class="h-10 w-full" />
				<Skeleton class="h-10 w-full" />
			</div>
		{:else if backups.error}
			<p class="text-bad">Couldn't list the backups: {backups.error.message}</p>
		{:else if backups.current?.length === 0}
			<p class="text-text-muted">No backups of this volume yet.</p>
		{:else}
			<ul class="divide-border border-border divide-y border-t">
				{#each backups.current ?? [] as backup (backup.key)}
					<li class="flex items-center gap-3 py-3">
						<div class="min-w-0 flex-1">
							<p class="text-text truncate font-semibold" title={backup.key}>
								{backup.lastModified
									? new Date(backup.lastModified).toLocaleString()
									: backup.label}
							</p>
							<p class="text-text-subtle truncate text-xs">
								{backup.label}, {formatBytes(backup.sizeBytes)}
							</p>
						</div>
						<Button onclick={() => requestRestore(backup)} variant="outline">
							Restore
						</Button>
					</li>
				{/each}
			</ul>
		{/if}
		<Dialog.Footer>
			<Button
				onclick={() => void backups?.refresh()}
				type="button"
				variant="outline">Refresh</Button
			>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<form
	action="?/restoreBackup"
	class="hidden"
	method="POST"
	bind:this={form}
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't queue the restore.",
			loading: "Queueing the restore",
			success: (data) =>
				data &&
				"restoreQueued" in data &&
				typeof data.restoreQueued === "string"
					? data.restoreQueued
					: "Restore queued.",
		}),
	)}
>
	<input name="volumeId" type="hidden" value={volume.id} />
	<input name="key" type="hidden" value={key} />
	<input name="mode" type="hidden" value={mode} />
	<input name="wipe" type="hidden" value={wipe ? "on" : ""} />
	<input name="stopServices" type="hidden" value={stopServices ? "on" : ""} />
	<input name="confirm" type="hidden" value={volume.name} />
</form>

<ConfirmDialog
	confirmLabel="Restore"
	confirmPhrase={volume.name}
	{description}
	destructive={mode !== "revision"}
	onConfirm={() => form?.requestSubmit()}
	title="Restore this backup?"
	bind:open={confirming}
>
	<fieldset class="space-y-2">
		<legend class="text-text mb-1 font-semibold">How</legend>
		{#each RESTORE_MODES as option (option.id)}
			{const unavailable = $derived(option.id === "revision" && isHostPath)}
			<label
				class="flex items-start gap-3 rounded-md border p-3 {mode === option.id
					? 'border-accent bg-accent-light'
					: 'border-border'} {unavailable ? 'opacity-50' : 'cursor-pointer'}"
			>
				<input
					checked={mode === option.id}
					class="mt-0.5"
					disabled={unavailable}
					name="restoreMode"
					onchange={() => {
						mode = option.id;
					}}
					type="radio"
					value={option.id}
				/>
				<span class="grid gap-0.5">
					<span class="text-text text-sm font-medium">{option.name}</span>
					<span class="text-text-muted text-xs">
						{unavailable
							? "Only for Docker volumes: a host path can't be cloned into a new one."
							: option.description}
					</span>
				</span>
			</label>
		{/each}
	</fieldset>
	{#if mode !== "revision"}
		<div class="border-border border-t">
			<CheckBox
				helperText="Delete everything in the volume first, so files that aren't in the backup don't survive."
				id="restore-wipe-{volume.id}"
				label="Wipe the volume first"
				name="wipeToggle"
				bind:checked={wipe}
			/>
			<CheckBox
				helperText="Stop the services using the volume while it's restored, and start them again after."
				id="restore-stop-{volume.id}"
				label="Stop services during the restore"
				name="stopServicesToggle"
				bind:checked={stopServices}
			/>
		</div>
	{/if}
</ConfirmDialog>
