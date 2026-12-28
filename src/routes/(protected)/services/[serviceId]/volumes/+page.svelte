<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import CheckBox from "#lib/components/check-box.svelte";
	import NewVolumeFields from "#lib/components/new-volume-fields.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { HOST_VOLUME_PREFIX } from "#lib/constants.js";
	import { getUnknownHostVolumes } from "#lib/remote/docker-infra.remote.js";
	import { getVolumeSizes } from "#lib/remote/volume-sizes.remote.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import MountRow from "./mount-row.svelte";
	import VolumeCombobox from "./volume-combobox.svelte";

	let volumeId = $state("");

	const { data } = $props();

	const known = $derived(
		data.volumes
			.filter((vol) => vol.kind === "volume")
			.map((vol) => vol.source),
	);
	const unknownHostVolumes = $derived(getUnknownHostVolumes(known));
	const hostVolumes = $derived(unknownHostVolumes.current ?? []);

	const sizes = $derived(
		getVolumeSizes(data.mounts.map((mount) => mount.volumeId)),
	);

	onMount(() => title.set(`${data.serviceLabel} · Storage`));

	let newVolumeOpen = $state(false);
	let newVolumeKind = $state<"bind" | "volume">("volume");
</script>

{#snippet newVolume()}
	<Button
		onclick={() => {
			newVolumeOpen = true;
		}}
		type="button"
		variant="outline">New volume</Button
	>
{/snippet}

<div class="flex flex-col gap-12">
	<PageSection
		description="Volumes keep a service's files across deploys. Changes apply on the next one."
		title="Storage"
	>
		{#if data.mounts.length === 0}
			<p class="text-text-muted">
				Nothing is mounted, so what this service writes is lost on every deploy.
			</p>
		{:else}
			<TableFrame label="Mounted volumes" minWidth="44rem">
				<thead>
					<tr>
						<th class="w-[26%]" scope="col">Volume</th>
						<th class="w-[26%]" scope="col">Mount path</th>
						<th class="w-[12%]" scope="col">Size</th>
						<th class="w-[20%]" scope="col">Last backup</th>
						<th class="w-[16%]" scope="col"
							><span class="sr-only">Actions</span></th
						>
					</tr>
				</thead>
				<tbody>
					{#each data.mounts as mount (mount.id)}
						<MountRow
							destinations={data.destinations}
							{mount}
							size={sizes.current?.find((row) => row.id === mount.volumeId)}
							volume={data.volumes.find((vol) => vol.id === mount.volumeId)}
						/>
					{/each}
				</tbody>
			</TableFrame>
		{/if}
	</PageSection>

	<PageSection action={newVolume} class="gap-7" title="Mount a volume">
		{#if data.volumes.length === 0 && hostVolumes.length === 0}
			<p class="text-text-muted">
				There's no volume to mount yet, make a new one.
			</p>
		{:else}
			<SettingsForm
				id="attach-volume"
				action="?/attachVolume"
				submitLabel="Mount volume"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't mount the volume.",
						loading: "Mounting the volume",
						success: "Volume mounted.",
					}),
				)}
			>
				<SettingsFields>
					<SettingsField
						for="volumeId"
						hint={volumeId.startsWith(HOST_VOLUME_PREFIX)
							? "Already on this machine, mounting it adds it to Volumes too"
							: undefined}
						label="Volume"
					>
						<VolumeCombobox
							{hostVolumes}
							id="volumeId"
							name="volumeId"
							volumes={data.volumes}
							bind:value={volumeId}
						/>
					</SettingsField>
					<SettingsField
						for="containerPath"
						hint="Where the files show up inside the container"
						label="Mount path"
					>
						<Input
							id="containerPath"
							name="containerPath"
							placeholder="/data"
							required
							type="text"
						/>
					</SettingsField>
				</SettingsFields>
				<SettingsToggles>
					<SettingsToggle
						checked={false}
						hint="The service can read the files, not change them."
						id="readOnly"
						label="Read-only"
						name="readOnly"
					/>
				</SettingsToggles>
			</SettingsForm>
		{/if}
	</PageSection>
</div>

<Dialog.Root bind:open={newVolumeOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>New volume</Dialog.Title>
			<Dialog.Description>
				A local storage source, created and mounted into this service in one
				step.
			</Dialog.Description>
		</Dialog.Header>

		<form
			action="?/createVolume"
			class="space-y-5"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't create the volume.",
					loading: "Creating the volume",
					onSuccess: () => {
						newVolumeOpen = false;
						return refreshAll();
					},
					success:
						"Volume created and mounted. Redeploy for it to take effect.",
				}),
			)}
		>
			<NewVolumeFields bind:kind={newVolumeKind} />

			<div>
				<label
					class="text-text mb-1.5 block font-semibold"
					for="newContainerPath"
				>
					Mount path in this container <span class="text-bad">*</span>
				</label>
				<Input
					id="newContainerPath"
					name="containerPath"
					placeholder="/data"
					required
					type="text"
				/>
				<p class="text-text-subtle mt-1.5 text-xs">
					Where the volume shows up inside the container, e.g.
					<code>/mnt/drive</code> or <code>/config</code>.
				</p>
			</div>
			<CheckBox
				checked={false}
				helperText="Mount this volume without write access"
				id="newReadOnly"
				label="Read-only"
				name="readOnly"
			/>

			<Dialog.Footer>
				<Button
					onclick={() => {
						newVolumeOpen = false;
					}}
					type="button"
					variant="outline"
				>
					Cancel
				</Button>
				<Button type="submit">Create volume</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
