<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";

	import { labelClass as label } from "#lib/components/form-styles.js";
	import ScheduleField from "#lib/components/schedule-field.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		destinations: { id: string; name: string }[];
		open: boolean;
		volume: {
			backupEnabled: boolean;
			backupPrefix: string | null;
			backupSchedule: string | null;
			id: string;
			name: string;
			s3DestinationId: string | null;
		};
	}

	let { destinations, open = $bindable(), volume }: Props = $props();

	let toggleForm = $state<HTMLFormElement | null>(null);
	let destinationId = $derived(
		volume.s3DestinationId ?? destinations[0]?.id ?? "",
	);

	/** Turns the volume's backups on or off, opening the settings when they were never set up. */
	export function toggle() {
		toggleForm?.requestSubmit();
	}
</script>

<form
	action="?/toggleBackup"
	class="hidden"
	method="POST"
	bind:this={toggleForm}
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't change the backup.",
			loading: "Updating backups",
			onFailure: (data) => {
				if (data?.needsSettings) {
					open = true;
				}
			},
			success: (data) =>
				data?.backupEnabled
					? `Backups on for ${volume.name}.`
					: `Backups off for ${volume.name}.`,
		}),
	)}
>
	<input name="volumeId" type="hidden" value={volume.id} />

	<input
		name="enabled"
		type="hidden"
		value={volume.backupEnabled ? "" : "on"}
	/>
</form>

<Dialog.Root bind:open>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>Back up {volume.name}</Dialog.Title>
			<Dialog.Description>
				When to back it up and where to. Saving turns backups on; the volume's
				own page has restores and the stop-services and pre-backup command
				options.
			</Dialog.Description>
		</Dialog.Header>

		{#if destinations.length === 0}
			<p class="text-text-muted text-sm">
				There's nowhere to send backups yet :

				<a class="text-accent underline" href={resolve("s3-destinations/new")}
					>add a backup destination</a
				>

				first.
			</p>
		{:else}
			<form
				action="?/configureBackup"
				class="space-y-5"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't save the backup settings.",
						loading: "Saving the backup settings",
						onSuccess: () => {
							open = false;
						},
						success: `Backups on for ${volume.name}.`,
					}),
				)}
			>
				<input name="volumeId" type="hidden" value={volume.id} />
				<ScheduleField
					id="backupSchedule-{volume.id}"
					name="backupSchedule"
					value={volume.backupSchedule}
				/>
				<div>
					<label class={label} for="s3DestinationId-{volume.id}"
						>Destination</label
					>

					<input name="s3DestinationId" type="hidden" value={destinationId} />

					<SelectRoot type="single" bind:value={destinationId}>
						<SelectTrigger class="w-full" id="s3DestinationId-{volume.id}">
							{destinations.find((d) => d.id === destinationId)?.name ??
								"Pick a destination"}
						</SelectTrigger>
						<SelectContent>
							{#each destinations as destination (destination.id)}
								<SelectItem label={destination.name} value={destination.id} />
							{/each}
						</SelectContent>
					</SelectRoot>
				</div>
				<div>
					<label class={label} for="backupPrefix-{volume.id}">
						Key prefix (optional)
					</label>
					<Input
						id="backupPrefix-{volume.id}"
						name="backupPrefix"
						placeholder="volumes/{volume.name}/"
						type="text"
						value={volume.backupPrefix ?? ""}
					/>
				</div>
				<Dialog.Footer>
					<Button
						onclick={() => {
							open = false;
						}}
						type="button"
						variant="outline"
					>
						Cancel
					</Button>
					<Button type="submit">Save and turn on</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
