<script lang="ts">
	import { resolve } from "$app/paths";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { onMount, untrack } from "svelte";

	import BackupRunsTable from "#lib/components/backups/runs-table.svelte";
	import CheckBox from "#lib/components/check-box.svelte";
	import { labelClass as label } from "#lib/components/form-styles.js";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import ScheduleField from "#lib/components/schedule-field.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import RestorePanel from "./restore-panel.svelte";

	const { data, form } = $props();
	const vol = $derived(data.volume);

	onMount(() => title.set(`${vol.name} · Backups`));

	let submitting = $state(false);
	let preCommandServiceId = $state(
		untrack(() => vol.backupPreCommandServiceId ?? ""),
	);
	const preCommandServiceLabel = $derived(
		data.services.find((service) => service.id === preCommandServiceId)?.name ??
			"First running service using this volume",
	);
	const destinationName = $derived(
		data.destinations.find((d) => d.id === vol.s3DestinationId)?.name ??
			"this destination",
	);

	let s3DestinationId = $state(untrack(() => vol.s3DestinationId ?? ""));
	const destinationLabel = $derived(
		data.destinations.find((d) => d.id === s3DestinationId)?.name ??
			"Pick a destination…",
	);
</script>

<PageSection
	description="Scheduled copies of this volume, kept on a destination."
	title="Backups"
>
	<form
		id="volume-backup"
		action="?/updateBackup"
		class="flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Saving the volume",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Saved.",
			}),
		)}
	>
		{#if form?.error}
			<p class="text-bad">{form.error}</p>
		{/if}

		<div class="border-border border-t">
			<CheckBox
				checked={vol.backupEnabled}
				helperText="Sends a copy to the destination below on schedule."
				id="backupEnabled"
				label="Enable scheduled backups"
				name="backupEnabled"
			/>
			<CheckBox
				checked={vol.backupStopServices}
				helperText="A consistent copy, at the cost of a short outage."
				id="backupStopServices"
				label="Stop services during the backup"
				name="backupStopServices"
			/>
		</div>

		<div class="grid gap-6 sm:grid-cols-2">
			<div>
				<label class={label} for="s3DestinationId">Destination</label>
				{#if data.destinations.length === 0}
					<p class="text-text-muted">
						No destinations configured yet.

						<a class="text-accent underline" href={resolve("s3-destinations")}
							>Add one</a
						>

						first.
					</p>
				{:else}
					<SelectRoot
						name="s3DestinationId"
						type="single"
						bind:value={s3DestinationId}
					>
						<SelectTrigger class="w-full" id="s3DestinationId"
							><span class="truncate">{destinationLabel}</span></SelectTrigger
						>
						<SelectContent>
							{#each data.destinations as dest (dest.id)}
								<SelectItem label={dest.name} value={dest.id} />
							{/each}
						</SelectContent>
					</SelectRoot>
				{/if}
			</div>
			<div>
				<label class={label} for="backupPrefix">Folder</label>
				<Input
					id="backupPrefix"
					name="backupPrefix"
					placeholder="backups/my-app"
					type="text"
					value={vol.backupPrefix ?? ""}
				/>
			</div>
		</div>

		<ScheduleField
			id="backupSchedule"
			name="backupSchedule"
			value={vol.backupSchedule}
		/>

		<div class="grid gap-6 sm:grid-cols-2">
			<div>
				<label class={label} for="backupPreCommand">Command to run first</label>
				<Input
					id="backupPreCommand"
					name="backupPreCommand"
					placeholder="pg_dump -U postgres -f /var/lib/postgresql/data/dump.sql app"
					type="text"
					value={vol.backupPreCommand ?? ""}
				/>
				<p class="mt-1.5 text-xs text-text-subtle">
					Runs with /bin/sh in the container while it's still running. Write the
					dump into this volume. A non-zero exit fails the backup.
				</p>
			</div>
			<div>
				<label class={label} for="backupPreCommandServiceId">Run it in</label>
				{#if data.services.length === 0}
					<p class="text-text-muted">No service mounts this volume yet.</p>
				{:else}
					<SelectRoot
						name="backupPreCommandServiceId"
						type="single"
						bind:value={preCommandServiceId}
					>
						<SelectTrigger class="w-full" id="backupPreCommandServiceId">
							{preCommandServiceLabel}
						</SelectTrigger>
						<SelectContent>
							<SelectItem
								label="First running service using this volume"
								value=""
							/>
							{#each data.services as service (service.id)}
								<SelectItem label={service.name} value={service.id} />
							{/each}
						</SelectContent>
					</SelectRoot>
				{/if}
			</div>
		</div>
	</form>
	<div><SaveButton form="volume-backup" pending={submitting} /></div>
</PageSection>

{#if vol.s3DestinationId}
	<RestorePanel {destinationName} volumeId={vol.id} volumeName={vol.name} />
{/if}

{#if data.runs.length > 0}
	<PageSection title="Runs">
		<BackupRunsTable runs={data.runs} />
	</PageSection>
{/if}
