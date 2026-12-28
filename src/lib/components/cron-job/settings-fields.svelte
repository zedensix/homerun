<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import CheckBox from "#lib/components/check-box.svelte";
	import ScheduleField from "#lib/components/schedule-field.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";

	interface CronJobSettingsValues {
		description: string | null;
		enabled: boolean;
		name: string;
		schedule: string;
		timeoutSeconds: number;
	}

	const { values }: { values: CronJobSettingsValues } = $props();
</script>

<Fields>
	<Field for="name" label="Name">
		<Input
			id="name"
			name="name"
			placeholder="Nightly database dump"
			type="text"
			value={values.name}
		/>
	</Field>
	<Field for="description" label="Description">
		<Input
			id="description"
			name="description"
			type="text"
			value={values.description ?? ""}
		/>
	</Field>
	<Field
		for="timeoutSeconds"
		hint="Seconds before a run is stopped."
		label="Timeout"
	>
		<Input
			id="timeoutSeconds"
			name="timeoutSeconds"
			placeholder="900"
			type="number"
			value={String(values.timeoutSeconds)}
		/>
	</Field>
</Fields>

<ScheduleField id="schedule" name="schedule" value={values.schedule} />

<div class="border-border border-t" data-slot="rows">
	<CheckBox
		checked={values.enabled}
		helperText="Off, it only runs when you press Run now or call the API."
		id="enabled"
		label="Enable schedule"
		name="enabled"
	/>
</div>
