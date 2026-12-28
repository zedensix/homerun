<script lang="ts">
	import PageSection from "#lib/components/page/section.svelte";
	import PublishedPortsFields from "#lib/components/published-ports-fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import type { PublishedPort } from "#lib/service/published-ports.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		svc: {
			containerPort: number;
			networkMode: string;
			publishedPorts: PublishedPort[];
		};
	}

	const { svc }: Props = $props();

	let submitting = $state(false);
</script>

<PageSection
	class="gap-7"
	description="Opens a port of this machine straight to the container, for what Traefik can't route by domain: a VPN, a game server, SSH or a database. A service with published ports stops its old container before starting the new one."
	title="Published ports"
>
	{#if svc.networkMode === "host"}
		<p class="text-text-muted">
			Host networking already opens every port the container listens on.
		</p>
	{:else}
		<SettingsForm
			id="service-published-ports"
			action="?/updatePublishedPorts"
			disabled={submitting}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the published ports.",
					loading: "Saving published ports",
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
			<PublishedPortsFields
				defaultContainerPort={svc.containerPort}
				ports={svc.publishedPorts}
			/>
		</SettingsForm>
	{/if}
</PageSection>
