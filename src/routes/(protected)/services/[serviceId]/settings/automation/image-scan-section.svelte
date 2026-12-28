<script lang="ts">
	import { resolve } from "$app/paths";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		svc: { id: string; imageScanEnabled: boolean };
	}

	const { svc }: Props = $props();

	let submitting = $state(false);
</script>

{#snippet description()}
	Looks for known vulnerabilities on every deploy. Results are under
	<a
		class="text-accent hover:underline"
		href={resolve("/(protected)/services/[serviceId]/security", {
			serviceId: svc.id,
		})}>Security</a
	>.
{/snippet}

<PageSection class="gap-7" {description} title="Image scanning">
	<SettingsForm
		id="image-scan"
		action="?/updateImageScan"
		disabled={submitting}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save image scanning.",
				loading: "Saving image scanning",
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
				checked={svc.imageScanEnabled}
				hint="Off, the image is pulled straight from its registry, without the scan or Homerun's mirror."
				id="imageScanEnabled"
				label="Scan this service's image"
				name="imageScanEnabled"
			/>
		</SettingsToggles>
	</SettingsForm>
</PageSection>
