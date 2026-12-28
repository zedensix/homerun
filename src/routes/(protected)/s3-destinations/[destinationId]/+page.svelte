<script lang="ts">
	import { resolve } from "$app/paths";
	import { PlugZap, RefreshCw } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import {
		describeDestination,
		DESTINATION_TYPE_LABELS,
	} from "#lib/backup/destinations.js";
	import Alert from "#lib/components/alert.svelte";
	import CapacityBar from "#lib/components/backups/capacity-bar.svelte";
	import BackupDestinationFields from "#lib/components/backups/destination-fields.svelte";
	import CopyBox from "#lib/components/copy/box.svelte";
	import Details from "#lib/components/data/details.svelte";
	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import State from "#lib/components/status/state.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import OrphanBackupsPanel from "./orphan-backups-panel.svelte";

	const { data, form } = $props();

	const destination = $derived(data.destination);

	onMount(() => title.set("Backup destination"));

	let submitting = $state(false);
	let testing = $state(false);
	let testResult = $state<{ error: string | null } | null>(null);
	let checking = $state(false);
	let savingThreshold = $state(false);
</script>

<div class="page">
	<PageHeader
		description="{DESTINATION_TYPE_LABELS[
			destination.type
		]}, {describeDestination(destination)}"
		title={destination.name}
	>
		{#snippet actions()}
			<form
				action="?/test"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "The destination test failed.",
						loading: "Writing a test file to the destination",
						onFailure: (failure) => {
							testResult = {
								error: String(failure?.error ?? "The test failed."),
							};
						},
						onSettled: () => {
							testing = false;
						},
						onStart: () => {
							testing = true;
							testResult = null;
						},
						onSuccess: () => {
							testResult = { error: null };
						},
						success: "The destination works.",
					}),
				)}
			>
				<Button disabled={testing} type="submit" variant="outline">
					<PlugZap class="size-4" />
					Test destination
				</Button>
			</form>
		{/snippet}
	</PageHeader>

	{#if testResult}
		<Alert
			title={testResult.error
				? "The test failed"
				: "It works: a test file was written and deleted again."}
			variant={testResult.error ? "error" : "success"}
		>
			{#if testResult.error}
				<span class="font-mono break-all whitespace-pre-wrap"
					>{testResult.error}</span
				>
			{/if}
		</Alert>
	{/if}

	<PageSection title="Volumes backed up here">
		{#if data.volumes.length === 0}
			<p class="text-text-muted">No volume uses this destination yet.</p>
		{:else}
			<ul class="border-border divide-border divide-y border-y">
				{#each data.volumes as volume (volume.id)}
					<li class="flex items-center justify-between gap-3 py-3">
						<a
							class="truncate font-semibold hover:underline"
							href={resolve("/(protected)/storage/[volumeId]", {
								volumeId: volume.id,
							})}>{volume.name}</a
						>
						<State
							label={volume.backupEnabled ? "Scheduled" : "Off"}
							tone={volume.backupEnabled ? "ok" : "off"}
						/>
					</li>
				{/each}
			</ul>
		{/if}
	</PageSection>

	{#if destination.type !== "s3"}
		<PageSection
			description="Checked every hour. Channels listening to Backup storage low hear when it gets too full."
			title="Space"
		>
			{#snippet action()}
				<form
					action="?/checkCapacity"
					method="POST"
					{@attach enhanced(
						enhanceToast({
							error: "Couldn't read the destination's size.",
							loading: "Measuring the destination",
							onSettled: () => {
								checking = false;
							},
							onStart: () => {
								checking = true;
							},
							success: "Measured.",
						}),
					)}
				>
					<Button disabled={checking} size="sm" type="submit" variant="outline">
						<RefreshCw class="size-3.5" />
						Check now
					</Button>
				</form>
			{/snippet}
			<div class="grid gap-6 md:grid-cols-[minmax(0,1fr)_14rem] md:items-end">
				<CapacityBar
					capacity={destination.capacity}
					checkedAt={destination.capacityCheckedAt}
					error={destination.capacityError}
					thresholdPercent={destination.capacityAlertPercent}
				/>
				<form
					id="capacity-alert"
					action="?/setCapacityAlert"
					method="POST"
					{@attach enhanced(
						enhanceToast({
							error: "Couldn't save the threshold.",
							loading: "Saving the threshold",
							onSettled: () => {
								savingThreshold = false;
							},
							onStart: () => {
								savingThreshold = true;
							},
							success: "Threshold saved.",
						}),
					)}
				>
					<label class={labelClass} for="capacityAlertPercent"
						>Alert past (% used)</label
					>
					<input
						id="capacityAlertPercent"
						class={inputClass}
						max="99"
						min="50"
						name="capacityAlertPercent"
						type="number"
						value={destination.capacityAlertPercent}
					/>
				</form>
			</div>
			{#if destination.type === "sftp" || destination.type === "webdav"}
				<p class="text-text-subtle text-xs">
					Space held by the server's own snapshots isn't counted as used. A
					deleted backup frees its space once they are gone too.
				</p>
			{/if}
			<div><SaveButton form="capacity-alert" pending={savingThreshold} /></div>
		</PageSection>
	{/if}

	<PageSection
		description="Test after saving: it uses the saved settings."
		title="Settings"
	>
		<form
			id="destination-settings"
			action="?/update"
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Check the form for errors.",
					loading: "Saving the destination",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: "Destination saved.",
				}),
			)}
		>
			{#if form?.error && !form.tested}
				<p class="text-bad">{form.error}</p>
			{/if}
			<BackupDestinationFields {destination} />
			<div class="sm:w-1/3">
				<label class={labelClass} for="backupKeep"
					>Backups to keep per volume</label
				>
				<input
					id="backupKeep"
					class={inputClass}
					min="1"
					name="backupKeep"
					placeholder="All"
					step="1"
					type="number"
					value={destination.backupKeep ?? ""}
				/>
				<p class="text-text-subtle mt-1 text-xs">
					Older ones are deleted after each good backup. Empty keeps all.
				</p>
			</div>
		</form>
		<div>
			<SaveButton form="destination-settings" pending={submitting} />
		</div>
	</PageSection>

	<PageSection
		description="Keep a copy outside Homerun. If this instance is lost, only this password, with restic, can restore the backups."
		title="Repository password"
	>
		<CopyBox
			label="restic password"
			truncate
			value={destination.resticPassword}
		/>
	</PageSection>

	<OrphanBackupsPanel destinationId={destination.id} />

	<PageSection title="Details">
		<Details
			items={[
				{ label: "Type", value: DESTINATION_TYPE_LABELS[destination.type] },
				{
					label: "Address",
					mono: true,
					value: describeDestination(destination),
				},
				{ label: "Added", value: timeAgo(destination.createdAt) },
				{ label: "Last changed", value: timeAgo(destination.updatedAt) },
			]}
		/>
	</PageSection>
</div>
