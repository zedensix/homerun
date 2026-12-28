<script lang="ts">
	import { HardDrive, Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { untrack } from "svelte";
	import type { SvelteSet } from "svelte/reactivity";

	import VolumeDiskSelect from "#lib/components/volume/disk-select.svelte";
	import { HOST_VOLUME_PREFIX } from "#lib/constants.js";
	import { getUnknownHostVolumes } from "#lib/remote/docker-infra.remote.js";
	import { getHostDisks } from "#lib/remote/volumes.remote.js";
	import { dataPathFor } from "#lib/service/link.js";

	import type { ServiceDraft } from "./draft.svelte";
	import { errorClass, label } from "./field-classes";
	import OptionRow from "./option-row.svelte";
	import type { DeployVolume, FieldErrors } from "./types";

	interface Props {
		draft: ServiceDraft;
		errors: FieldErrors;
		opened: SvelteSet<string>;
		templateVolumes: string[];
		volumes: DeployVolume[];
	}

	const { draft, errors, opened, templateVolumes, volumes }: Props = $props();

	const NEW_VOLUME = "new";

	interface VolumeRow {
		containerPath: string;
		disk: string;
		newName: string;
		readOnly: boolean;
		volumeId: string;
	}

	const volumeRows = $state<VolumeRow[]>(
		untrack(() =>
			templateVolumes.map((containerPath) => ({
				containerPath,
				disk: "",
				newName: "",
				readOnly: false,
				volumeId: NEW_VOLUME,
			})),
		),
	);
	let defaultRow: VolumeRow | null = null;
	let defaultPath = "";

	$effect(() => {
		const path = dataPathFor(draft.image, draft.tag);
		untrack(() => {
			const untouched =
				defaultRow &&
				volumeRows.includes(defaultRow) &&
				defaultRow.containerPath === defaultPath;
			if (untouched && defaultRow) {
				if (path) {
					defaultRow.containerPath = path;
				} else {
					volumeRows.splice(volumeRows.indexOf(defaultRow), 1);
				}
			} else if (path && volumeRows.length === 0) {
				volumeRows.push({
					containerPath: path,
					disk: "",
					newName: "",
					readOnly: false,
					volumeId: NEW_VOLUME,
				});
				defaultRow = volumeRows[0];
			}
			defaultPath = path ?? "";
		});
	});

	let detectedRows: { path: string; row: VolumeRow }[] = [];

	$effect(() => {
		const paths = draft.detected?.volumes ?? [];
		untrack(() => {
			for (const { path, row } of detectedRows) {
				const untouched =
					row.containerPath === path &&
					row.volumeId === NEW_VOLUME &&
					row.newName === "" &&
					!row.readOnly;
				if (untouched && volumeRows.includes(row) && !paths.includes(path)) {
					volumeRows.splice(volumeRows.indexOf(row), 1);
				}
			}
			detectedRows = detectedRows.filter(({ row }) => volumeRows.includes(row));
			for (const path of paths) {
				if (volumeRows.some((row) => row.containerPath === path)) {
					continue;
				}
				volumeRows.push({
					containerPath: path,
					disk: "",
					newName: "",
					readOnly: false,
					volumeId: NEW_VOLUME,
				});
				detectedRows.push({ path, row: volumeRows[volumeRows.length - 1] });
			}
		});
	});

	const knownVolumeSources = $derived(
		volumes.filter((v) => v.kind === "volume").map((v) => v.source),
	);
	const unknownHostVolumes = $derived(
		getUnknownHostVolumes(knownVolumeSources),
	);
	const hostVolumes = $derived(unknownHostVolumes.current ?? []);
	const hostDisks = getHostDisks();
	const disks = $derived(hostDisks.current ?? []);

	function addVolumeRow() {
		volumeRows.push({
			containerPath: "",
			disk: "",
			newName: "",
			readOnly: false,
			volumeId: NEW_VOLUME,
		});
	}

	const summary = $derived.by(() => {
		if (volumeRows.length === 0) {
			return "None";
		}
		return volumeRows.length === 1
			? `1 volume${volumeRows[0].containerPath ? `, at ${volumeRows[0].containerPath}` : ""}`
			: `${volumeRows.length} volumes`;
	});

	function volumeLabel(id: string): string {
		if (id === NEW_VOLUME) {
			return "New volume";
		}
		if (id.startsWith(HOST_VOLUME_PREFIX)) {
			return id.slice(HOST_VOLUME_PREFIX.length);
		}
		return volumes.find((v) => v.id === id)?.name ?? "Select a volume";
	}
</script>

<OptionRow icon={HardDrive} id="volumes" label="Volumes" {opened} {summary}>
	<div class="flex flex-col gap-5">
		{#each volumeRows as row, i}
			<div class="flex flex-wrap items-end gap-3">
				<input name="volumeId" type="hidden" value={row.volumeId} />
				<input name="volumeNewName" type="hidden" value={row.newName} />
				<input
					name="volumeDisk"
					type="hidden"
					value={row.volumeId === NEW_VOLUME ? row.disk : ""}
				/>
				<input
					name="volumeReadOnly"
					type="hidden"
					value={row.readOnly ? "on" : "off"}
				/>
				<div class="min-w-48 flex-1">
					<label class={label} for="volumeId-{i}">Volume</label>
					<SelectRoot type="single" bind:value={row.volumeId}>
						<SelectTrigger class="w-full" id="volumeId-{i}">
							{volumeLabel(row.volumeId)}
						</SelectTrigger>
						<SelectContent>
							<SelectItem label="New volume" value={NEW_VOLUME} />
							{#each volumes as vol (vol.id)}
								<SelectItem label={vol.name} value={vol.id} />
							{/each}
							{#if hostVolumes.length > 0}
								<div
									class="text-text-subtle px-2 py-1.5 text-[0.6875rem] font-medium"
								>
									On this machine
								</div>
								{#each hostVolumes as hostName (hostName)}
									<SelectItem
										label={hostName}
										value="{HOST_VOLUME_PREFIX}{hostName}"
									/>
								{/each}
							{/if}
						</SelectContent>
					</SelectRoot>
				</div>
				{#if row.volumeId === NEW_VOLUME}
					<div class="min-w-48 flex-1">
						<label class={label} for="volumeNewName-{i}">Volume name</label>
						<Input
							id="volumeNewName-{i}"
							placeholder={i === 0
								? `${draft.slug || "my-app"}-data`
								: `${draft.slug || "my-app"}-data-${i}`}
							type="text"
							bind:value={row.newName}
						/>
					</div>
					{#if disks.length > 1}
						<div class="min-w-48 flex-1">
							<label class={label} for="volumeDisk-{i}">Disk</label>
							<VolumeDiskSelect
								id="volumeDisk-{i}"
								{disks}
								bind:value={row.disk}
							/>
						</div>
					{/if}
				{/if}
				<div class="min-w-48 flex-1">
					<label class={label} for="volumeContainerPath-{i}">Mount path</label>
					<Input
						id="volumeContainerPath-{i}"
						name="volumeContainerPath"
						placeholder="/data"
						type="text"
						bind:value={row.containerPath}
					/>
				</div>
				<label
					class="flex h-9 items-center gap-2 text-sm text-text"
					for="volumeReadOnly-{i}"
				>
					<Checkbox id="volumeReadOnly-{i}" bind:checked={row.readOnly} />
					Read-only
				</label>
				<Button
					aria-label="Remove"
					class="text-text-muted shrink-0"
					onclick={() => volumeRows.splice(i, 1)}
					size="icon"
					variant="ghost"
				>
					<Trash2 class="size-4" />
				</Button>
			</div>
		{/each}

		{#if volumeRows.length === 0}
			<p class="text-text-muted">
				Files written outside a volume are lost on the next deploy.
			</p>
		{:else if disks.length > 1}
			<p class="text-text-subtle text-xs">
				A new volume can't move to another disk once it exists.
			</p>
		{/if}
		{#if errors?.volumes}
			<p class={errorClass}>{errors.volumes[0]}</p>
		{/if}
		<div>
			<Button onclick={addVolumeRow} variant="outline">
				<Plus class="size-4" />
				Add volume
			</Button>
		</div>
	</div>
</OptionRow>
