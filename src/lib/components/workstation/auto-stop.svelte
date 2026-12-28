<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";
	import { untrack } from "svelte";

	import PageSection from "#lib/components/page/section.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { workstationStatus } from "#lib/remote/workstations.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { clockTime } from "#lib/ui/metrics-format.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import type { AutoStopMode } from "#lib/workstation/index.js";

	interface Props {
		id: string;
		minutes: number | null;
		mode: AutoStopMode | null;
	}

	const { id, minutes, mode }: Props = $props();

	const OPTIONS: { hint: string; label: string; value: string }[] = [
		{ hint: "It runs until you stop it.", label: "Never", value: "off" },
		{
			hint: "An open tab keeps it running.",
			label: "When nobody uses it",
			value: "idle",
		},
		{
			hint: "Counted from its start, open tab or not.",
			label: "After a set time",
			value: "timer",
		},
	];

	const status = $derived(workstationStatus(id));
	const stopsAt = $derived(
		status.current?.status.state === "running"
			? status.current.autoStopAt
			: null,
	);

	let picked = $state<string>(untrack(() => mode ?? "off"));
	let after = $state(untrack(() => minutes ?? 60));
	let saving = $state(false);

	const option = $derived(OPTIONS.find((entry) => entry.value === picked));
</script>

<SettingsForm
	id="workstation-auto-stop"
	action="?/autoStop"
	disabled={saving}
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't save the auto-stop.",
			loading: "Saving the auto-stop",
			onComplete: () => status.refresh(),
			onSettled: () => {
				saving = false;
			},
			onStart: () => {
				saving = true;
			},
			success: "Auto-stop saved.",
		}),
	)}
>
	<PageSection
		description={stopsAt
			? `Stops around ${clockTime(new Date(stopsAt).getTime())}${mode === "idle" ? ", later if a tab is still open" : ""}. Saving restarts the countdown.`
			: "Stops the container and keeps the home directory."}
		title="Auto-stop"
	>
		<Fields>
			<Field for="autoStopMode" hint={option?.hint} label="Stop it">
				<Select.Root name="autoStopMode" type="single" bind:value={picked}>
					<Select.Trigger class="w-full" id="autoStopMode">
						{option?.label}
					</Select.Trigger>
					<Select.Content>
						{#each OPTIONS as entry (entry.value)}
							<Select.Item label={entry.label} value={entry.value} />
						{/each}
					</Select.Content>
				</Select.Root>
			</Field>
			{#if picked !== "off"}
				<Field for="autoStopMinutes" label="After, in minutes">
					<Input
						id="autoStopMinutes"
						max={10_080}
						min={5}
						name="autoStopMinutes"
						type="number"
						bind:value={after}
					/>
				</Field>
			{/if}
		</Fields>
	</PageSection>
</SettingsForm>
