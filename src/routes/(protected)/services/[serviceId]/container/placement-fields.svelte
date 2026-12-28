<script lang="ts">
	import { Checkbox } from "@zedensix/ui/checkbox";
	import { Textarea } from "@zedensix/ui/textarea";

	import AdvancedDisclosure from "#lib/components/advanced-disclosure.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";

	interface Props {
		collapsible: boolean;
		errors: Record<string, string[]> | undefined;
		values: Record<string, string>;
	}

	const { collapsible, errors, values }: Props = $props();
</script>

<AdvancedDisclosure
	{collapsible}
	description="Which swarm nodes run the replicas"
	label="Placement"
>
	<div class="flex flex-col gap-1.5">
		<span class="text-text font-semibold">Node roles</span>
		<div class="flex flex-wrap gap-5">
			<label class="flex h-9 items-center gap-2">
				<Checkbox
					checked={values.placementManager === "on"}
					name="placementManager"
				/>
				Manager
			</label>
			<label class="flex h-9 items-center gap-2">
				<Checkbox
					checked={values.placementWorker === "on"}
					name="placementWorker"
				/>
				Worker
			</label>
		</div>
		{#if errors?.placementRoles}
			<span class="text-bad text-xs">{errors.placementRoles[0]}</span>
		{/if}
	</div>
	<SettingsFields>
		<SettingsField
			error={errors?.placementConstraints?.[0]}
			for="placementConstraints"
			label="Constraints"
		>
			{#snippet hint()}
				Node labels, one per line: <code>key==value</code> or
				<code>key!=value</code>. All of them have to match, a replica no node
				satisfies stays pending.
			{/snippet}
			<Textarea
				class="font-mono"
				value={values.placementConstraints}
				id="placementConstraints"
				name="placementConstraints"
				placeholder={"env==staging\ndisk!=hdd"}
				rows={3}
			/>
		</SettingsField>
		<SettingsField
			error={errors?.placementPreferences?.[0]}
			for="placementPreferences"
			hint="Node label keys, one per line. Replicas are spread evenly over that label's values."
			label="Spread across"
		>
			<Textarea
				class="font-mono"
				value={values.placementPreferences}
				id="placementPreferences"
				name="placementPreferences"
				placeholder="zone"
				rows={3}
			/>
		</SettingsField>
	</SettingsFields>
</AdvancedDisclosure>
