<script lang="ts">
	import PageSection from "#lib/components/page/section.svelte";
	import ScheduleField from "#lib/components/schedule-field.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		cronError?: string;
		svc: {
			cronEnabled: boolean;
			cronLastRunAt: Date | null;
			cronSchedule: string | null;
		};
	}

	const { cronError, svc }: Props = $props();

	let enabled = $derived(svc.cronEnabled);
	let submitting = $state(false);
</script>

{#snippet description()}
	Pulls the image again and redeploys, for a tag that moves like
	<code>latest</code>.
	{#if svc.cronLastRunAt}Last run {timeAgo(svc.cronLastRunAt)}.{/if}
{/snippet}

<PageSection class="gap-7" {description} title="Auto-redeploy schedule">
	<SettingsForm
		id="auto-redeploy"
		action="?/updateCron"
		disabled={submitting}
		{@attach enhanced(
			enhanceToast({
				error: "Check the schedule for errors.",
				loading: "Saving the schedule",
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
		<SettingsToggles>
			<SettingsToggle
				id="cronEnabled"
				label="Redeploy on a schedule"
				name="cronEnabled"
				bind:checked={enabled}
			/>
		</SettingsToggles>
		<div hidden={!enabled}>
			<ScheduleField
				id="cronSchedule"
				name="cronSchedule"
				value={svc.cronSchedule}
			/>
		</div>
		{#if cronError}
			<p class="text-bad text-xs">{cronError}</p>
		{/if}
	</SettingsForm>
</PageSection>
