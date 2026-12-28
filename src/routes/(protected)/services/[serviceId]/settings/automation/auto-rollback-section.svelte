<script lang="ts">
	import { resolve } from "$app/paths";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		svc: { autoRollback: boolean; id: string };
	}

	const { svc }: Props = $props();

	let submitting = $state(false);
</script>

{#snippet description()}
	Every new version is watched for 90 seconds. Past ones are under
	<a
		class="text-accent hover:underline"
		href={resolve("/(protected)/services/[serviceId]/environments/revisions", {
			serviceId: svc.id,
		})}>Revisions</a
	>.
{/snippet}

<PageSection class="gap-7" {description} title="Auto-rollback">
	<SettingsForm
		id="auto-rollback"
		action="?/updateAutoRollback"
		disabled={submitting}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save auto-rollback.",
				loading: "Saving auto-rollback",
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
				checked={svc.autoRollback}
				hint="Redeploys the last healthy version. Off, the unhealthy one stays and you only hear about it."
				id="autoRollback"
				label="Auto-rollback when a new revision is unhealthy"
				name="autoRollback"
			/>
		</SettingsToggles>
	</SettingsForm>
</PageSection>
