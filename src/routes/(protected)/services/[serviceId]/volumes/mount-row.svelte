<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import { volumeBackupState } from "#lib/backup/volume-state.js";
	import State from "#lib/components/status/state.svelte";
	import VolumeSize from "#lib/components/storage/volume-size.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { VolumeSizeRow } from "#lib/remote/volume-sizes.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import EditMount from "./edit-mount.svelte";
	import MountBackup from "./mount-backup.svelte";
	import RestoreDialog from "./restore-dialog.svelte";

	interface Props {
		destinations: { id: string; name: string }[];
		mount: {
			containerPath: string;
			id: string;
			outcome: {
				error: string | null;
				failed: boolean;
				lastSuccessAt: Date | null;
			} | null;
			readOnly: boolean;
			volumeId: string;
			volumeName: string;
		};
		size: VolumeSizeRow | undefined;
		volume:
			| {
					backupEnabled: boolean;
					backupPrefix: string | null;
					backupSchedule: string | null;
					id: string;
					kind: string;
					name: string;
					s3DestinationId: string | null;
			  }
			| undefined;
	}

	const { destinations, mount, size, volume }: Props = $props();

	let editing = $state(false);
	let scheduling = $state(false);
	let restoring = $state(false);
	let backup = $state<MountBackup>();
	let detachForm = $state<HTMLFormElement>();

	const params = $derived({ volumeId: mount.volumeId });
</script>

<tr data-row>
	<th scope="row">
		<TableName
			detail={mount.readOnly ? "Read-only" : null}
			href={resolve("/(protected)/storage/[volumeId]", params)}
			name={mount.volumeName}
		/>
	</th>
	<td class="font-mono text-[0.8125rem] wrap-anywhere">{mount.containerPath}</td
	>
	<td><VolumeSize {size} /></td>
	<td>
		{#if volume}
			<State
				{...volumeBackupState({
					backupEnabled: volume.backupEnabled,
					error: mount.outcome?.error ?? null,
					failed: mount.outcome?.failed ?? false,
					lastSuccessAt: mount.outcome?.lastSuccessAt ?? null,
					used: true,
				})}
			/>
		{/if}
	</td>
	<td>
		<div class="flex items-center justify-end gap-1">
			<Button
				href={resolve("/(protected)/storage/[volumeId]/files", params)}
				variant="outline">Browse</Button
			>
			<RowMenu class="ml-0" label="Actions for {mount.volumeName}">
				<DropdownMenu.Item onSelect={() => (editing = true)}
					>Edit the mount</DropdownMenu.Item
				>
				{#if volume}
					<DropdownMenu.Item onSelect={() => (scheduling = true)}
						>Backup settings</DropdownMenu.Item
					>
					<DropdownMenu.Item onSelect={() => backup?.toggle()}
						>{volume.backupEnabled
							? "Turn backups off"
							: "Turn backups on"}</DropdownMenu.Item
					>
					<DropdownMenu.Item
						disabled={!volume.s3DestinationId}
						onSelect={() => (restoring = true)}
						>Restore a backup</DropdownMenu.Item
					>
				{/if}
				<DropdownMenu.Separator />
				<DropdownMenu.Item
					onSelect={() => detachForm?.requestSubmit()}
					variant="destructive">Remove the mount</DropdownMenu.Item
				>
			</RowMenu>
		</div>
		<form
			bind:this={detachForm}
			class="hidden"
			action="?/detachVolume"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't remove the mount.",
					loading: "Removing the mount",
					success: "Mount removed.",
				}),
			)}
		>
			<input name="mountId" type="hidden" value={mount.id} />
		</form>
		<EditMount {mount} bind:open={editing} />
		{#if volume}
			<MountBackup
				bind:this={backup}
				{destinations}
				{volume}
				bind:open={scheduling}
			/>
			<RestoreDialog {volume} bind:open={restoring} />
		{/if}
	</td>
</tr>
