<script lang="ts">
	import ExposedPortsFields from "#lib/components/exposed-ports-fields.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import type { ExposedPort } from "#lib/service/published-ports.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		svc: {
			exposedPorts: ExposedPort[];
			networkMode: string;
		};
	}

	const { svc }: Props = $props();

	let submitting = $state(false);
</script>

<PageSection
	class="gap-7"
	description="Lists other ports the container listens on, for docker inspect. It opens nothing, and swarm mode ignores it."
	title="Exposed ports"
>
	{#if svc.networkMode === "host"}
		<p class="text-text-muted">
			Host networking already opens every port the container listens on.
		</p>
	{:else}
		<SettingsForm
			id="service-exposed-ports"
			action="?/updateExposedPorts"
			disabled={submitting}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the exposed ports.",
					loading: "Saving exposed ports",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: "Saved. Redeploy for it to take effect.",
				}),
			)}
		>
			<ExposedPortsFields ports={svc.exposedPorts} />
		</SettingsForm>
	{/if}
</PageSection>
