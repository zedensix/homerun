<script lang="ts">
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import RuntimeFields from "#lib/components/runtime-fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import { joinShellWords } from "#lib/util/shell-words.js";

	const { data, form } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Runtime`));

	const values = $derived(
		(form?.values as Record<string, string> | undefined) ?? {
			capAdd: (svc.capAdd ?? []).join(", "),
			command: svc.command ? joinShellWords(svc.command) : "",
			devices: (svc.devices ?? []).join("\n"),
			entrypoint: svc.entrypoint ? joinShellWords(svc.entrypoint) : "",
			labels: Object.entries(svc.labels ?? {})
				.map(([key, value]) => `${key}=${value}`)
				.join("\n"),
			privileged: svc.privileged ? "on" : "",
			runAsUser: svc.runAsUser ?? "",
		},
	);
	const errors = $derived(form?.errors as Record<string, string[]> | undefined);

	let submitting = $state(false);
</script>

{#snippet back()}
	<a
		class="text-text-muted hover:text-text font-semibold"
		href={resolve("/(protected)/services/[serviceId]/container", {
			serviceId: svc.id,
		})}>Back to resources</a
	>
{/snippet}

<PageSection
	action={back}
	class="gap-7"
	description="How the container starts and what it can reach on the host. Changes apply on the next deploy."
	title="Runtime"
>
	<SettingsForm
		id="runtime-settings"
		action="?/updateRuntime"
		disabled={submitting}
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Saving runtime settings",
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
		{#if form?.error}
			<Alert>{form.error}</Alert>
		{/if}

		<RuntimeFields
			{errors}
			hostAccess={data.hostAccess}
			swarm={data.orchestrationMode === "swarm"}
			{values}
		/>
	</SettingsForm>
</PageSection>
