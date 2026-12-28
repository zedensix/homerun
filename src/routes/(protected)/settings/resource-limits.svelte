<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import {
		RESOURCE_KINDS,
		RESOURCE_LABELS,
		type ResourceThresholds,
	} from "#lib/resource/thresholds.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { saveToast } from "#lib/ui/toast.js";

	interface Props {
		thresholds: ResourceThresholds;
		timing: { reminderMinutes: number; sustainSeconds: number };
	}

	const { thresholds, timing }: Props = $props();
</script>

<SettingsForm
	id="resource-limits"
	action="?/updateResources"
	{@attach enhanced(saveToast("Resource limits"))}
>
	<TableFrame label="Resource limits" minWidth="20rem">
		<thead>
			<tr>
				<th class="w-1/2">Resource</th>
				<th class="w-1/4">Warning %</th>
				<th class="w-1/4">Critical %</th>
			</tr>
		</thead>
		<tbody>
			{#each RESOURCE_KINDS as kind (kind)}
				<tr>
					<th class="font-semibold" scope="row">{RESOURCE_LABELS[kind]}</th>
					<td>
						<Input
							aria-label="{RESOURCE_LABELS[kind]} soft threshold"
							class="max-w-28"
							max="100"
							min="1"
							name="{kind}Soft"
							type="number"
							value={thresholds[kind].soft}
						/>
					</td>
					<td>
						<Input
							aria-label="{RESOURCE_LABELS[kind]} hard threshold"
							class="max-w-28"
							max="100"
							min="1"
							name="{kind}Hard"
							type="number"
							value={thresholds[kind].hard}
						/>
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
	<SettingsFields>
		<SettingsField
			for="sustainSeconds"
			hint="Seconds past a limit. The disk alerts at once"
			label="Alert after"
		>
			<Input
				id="sustainSeconds"
				max="3600"
				min="0"
				name="sustainSeconds"
				type="number"
				value={timing.sustainSeconds}
			/>
		</SettingsField>
		<SettingsField
			for="reminderMinutes"
			hint="Minutes. 0 for never"
			label="Remind every"
		>
			<Input
				id="reminderMinutes"
				max="1440"
				min="0"
				name="reminderMinutes"
				type="number"
				value={timing.reminderMinutes}
			/>
		</SettingsField>
	</SettingsFields>
</SettingsForm>
