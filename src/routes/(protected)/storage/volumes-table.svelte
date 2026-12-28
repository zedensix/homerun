<script lang="ts">
	import { resolve } from "$app/paths";
	import { CloudUpload, FolderOpen, SquareCheck, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import { volumeBackupState } from "#lib/backup/volume-state.js";
	import State from "#lib/components/status/state.svelte";
	import VolumeSize from "#lib/components/storage/volume-size.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { ListSelection } from "#lib/list/selection.svelte.js";
	import { getVolumeSizes } from "#lib/remote/volume-sizes.remote.js";

	interface VolumeRow {
		backupEnabled: boolean;
		id: string;
		name: string;
		outcome: {
			error: string | null;
			failed: boolean;
			lastSuccessAt: Date | null;
		} | null;
		s3DestinationId: string | null;
		source: string;
		users: { serviceId: string; serviceName: string }[];
	}

	interface Props {
		ondelete: (volume: VolumeRow) => void;
		selecting: boolean;
		selection: ListSelection;
		volumes: VolumeRow[];
	}

	let {
		ondelete,
		selecting = $bindable(),
		selection,
		volumes,
	}: Props = $props();

	const sizes = $derived(getVolumeSizes(volumes.map((volume) => volume.id)));
</script>

<TableFrame label="Volumes">
	<thead>
		<tr>
			<th class="w-[28%]" scope="col">
				{#if selecting}
					<label class="inline-flex items-center gap-3">
						<Checkbox
							aria-label="Select all volumes"
							checked={selection.allVisible}
							indeterminate={selection.count > 0 && !selection.allVisible}
							onCheckedChange={() => selection.toggleAllVisible()}
						/>
						Volume
					</label>
				{:else}
					Volume
				{/if}
			</th>
			<th class="w-[24%]" scope="col">Used by</th>
			<th class="w-[14%]" scope="col">Size</th>
			<th class="w-[20%]" scope="col">Last backup</th>
			<th class="w-[14%]" scope="col"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each volumes as volume (volume.id)}
			{const params = $derived({ volumeId: volume.id })}
			<tr data-row data-selected={selection.has(volume.id) || undefined}>
				<th scope="row">
					<span class="flex items-center gap-3">
						{#if selecting}
							<Checkbox
								class="z-10"
								aria-label="Select {volume.name}"
								checked={selection.has(volume.id)}
								onCheckedChange={() => selection.toggle(volume.id)}
							/>
						{/if}
						<TableName
							href={resolve("/(protected)/storage/[volumeId]", params)}
							name={volume.name}
						/>
					</span>
				</th>
				<td>
					{#each volume.users as user, index (user.serviceId)}{index > 0
							? ", "
							: ""}<a
							class="hover:text-text relative z-10"
							href={resolve("/(protected)/services/[serviceId]", {
								serviceId: user.serviceId,
							})}>{user.serviceName}</a
						>{:else}Nothing{/each}
				</td>
				<td>
					<VolumeSize
						size={sizes.current?.find((row) => row.id === volume.id)}
					/>
				</td>
				<td>
					<State
						{...volumeBackupState({
							backupEnabled: volume.backupEnabled,
							error: volume.outcome?.error ?? null,
							failed: volume.outcome?.failed ?? false,
							lastSuccessAt: volume.outcome?.lastSuccessAt ?? null,
							used: volume.users.length > 0,
						})}
					/>
				</td>
				<td>
					<div class="flex items-center justify-end gap-1">
						<Button
							class="text-text-muted relative z-10"
							aria-label="Browse files in {volume.name}"
							href={resolve("/(protected)/storage/[volumeId]/files", params)}
							size="icon"
							variant="ghost"
						>
							<FolderOpen class="size-4" />
						</Button>
						<RowMenu class="ml-0" label="Actions for {volume.name}">
							<DropdownMenu.Item>
								{#snippet child({ props })}
									<a
										{...props}
										href={resolve("/(protected)/storage/[volumeId]", params)}
										><CloudUpload class="size-4" />Backup settings</a
									>
								{/snippet}
							</DropdownMenu.Item>
							<DropdownMenu.Item
								onSelect={() => {
									selecting = true;
									if (!selection.has(volume.id)) {
										selection.toggle(volume.id);
									}
								}}
							>
								<SquareCheck class="size-4" />Select
							</DropdownMenu.Item>
							<DropdownMenu.Separator />
							<DropdownMenu.Item
								onSelect={() => ondelete(volume)}
								variant="destructive"
							>
								<Trash2 class="size-4" />Delete
							</DropdownMenu.Item>
						</RowMenu>
					</div>
				</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>
