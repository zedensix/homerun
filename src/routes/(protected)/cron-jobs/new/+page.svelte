<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import CronJobFields from "#lib/components/cron-job/fields.svelte";
	import CronJobSettingsFields from "#lib/components/cron-job/settings-fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("New schedule"));

	let submitting = $state(false);
</script>

<div class="page">
	<PageHeader
		description="Runs on its schedule, or whenever you press Run now."
		title="New schedule"
	/>

	{#if form?.error}
		<Alert>
			{form.error}
		</Alert>
	{/if}

	<SettingsForm
		id="new-cron-job"
		action="?/create"
		disabled={submitting}
		submitLabel="Create cron job"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't create that cron job.",
				loading: "Creating the cron job",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Cron job created.",
			}),
		)}
	>
		<CronJobSettingsFields
			values={{
				description: null,
				enabled: true,
				name: "",
				schedule: "0 3 * * *",
				timeoutSeconds: 900,
			}}
		/>
		<CronJobFields
			hostAccess={data.hostAccess}
			remoteHosts={data.remoteHosts}
			values={{
				command: null,
				dockerSocket: false,
				envVars: {},
				files: [],
				image: null,
				kind: "image",
				mounts: [],
				registryUrl: null,
				registryUsername: null,
				remoteHostId: null,
				runAsUser: null,
				runtime: null,
				secretEnvKeys: [],
				source: null,
				tag: "latest",
			}}
			volumes={data.volumes}
		/>
		{#snippet actions()}
			<Button href={resolve("scheduling")} variant="outline">Cancel</Button>
		{/snippet}
	</SettingsForm>
</div>
