<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import CheckBox from "#lib/components/check-box.svelte";
	import CommandStrip from "#lib/components/command-strip.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import ErrorViews from "../error-views.svelte";
	import TrackingToggle from "../tracking-toggle.svelte";
	import SdkSetup from "./sdk-setup.svelte";
	import SourceMaps from "./source-maps.svelte";

	const { data } = $props();
	const serviceId = $derived(data.service.id);
	const actions = $derived(
		resolve("/(protected)/services/[serviceId]/observability/errors", {
			serviceId,
		}),
	);

	onMount(() => title.set(`${data.serviceLabel} · Error tracking setup`));

	const serverDsn = $derived(
		(data.project.internalDsn ? data.dsns.internal : null) ??
			data.dsns.public ??
			"",
	);

	let saving = $state(false);
	let rotateOpen = $state(false);
	let rotateForm = $state<HTMLFormElement>();
</script>

<EntityToolbar searchable={false}>
	{#snippet trailing()}<ErrorViews {serviceId} />{/snippet}
</EntityToolbar>

<PageSection
	description="Any official Sentry SDK reports to one of these addresses."
	title="Connect your app"
>
	<div class="flex flex-col gap-3">
		{#if data.dsns.public}
			<CommandStrip label="Public DSN" value={data.dsns.public} />
		{/if}
		{#if data.dsns.internal}
			<CommandStrip label="Internal DSN" value={data.dsns.internal} />
		{/if}
	</div>
	<SdkSetup
		injected={data.project.injectEnv}
		publicDsn={data.dsns.public ?? ""}
		{serverDsn}
	/>
	<p class="text-text-subtle text-xs">
		Up to {data.limits.eventsPerMinute} errors a minute, the newest {data.limits
			.eventsKept}
		of each kept for {data.limits.retentionDays} days. Performance traces and session
		replays are dropped.
	</p>
</PageSection>

<PageSection class="gap-2" title="On each deploy">
	<form
		id="error-tracking-settings"
		action="{actions}?/settings"
		class="flex flex-col"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Saving error tracking settings",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: "Error tracking settings saved.",
			}),
		)}
	>
		<CheckBox
			checked={data.project.injectEnv}
			helperText="SENTRY_DSN, SENTRY_RELEASE and SENTRY_ENVIRONMENT. Variables you set yourself win."
			id="injectEnv"
			label="Give the app its Sentry variables"
			name="injectEnv"
		/>
		<CheckBox
			checked={data.project.internalDsn}
			helperText={data.dsns.internal
				? "For an app that can't reach the dashboard's public address."
				: "Not available: the dashboard isn't in a container on the Homerun network."}
			id="internalDsn"
			label="Use the internal DSN"
			name="internalDsn"
		/>
	</form>
	<div class="pt-5">
		<SaveButton form="error-tracking-settings" pending={saving} />
	</div>
</PageSection>

<SourceMaps
	action="{actions}?/deleteSourceMaps"
	releases={data.sourceMaps}
	{serviceId}
/>

<PageSection class="gap-2" title="Danger zone">
	<div>
		<div
			class="border-border flex items-center justify-between gap-6 border-b py-4"
		>
			<div class="flex min-w-0 flex-col gap-0.5">
				<p class="text-text font-semibold">Rotate the key</p>
				<p class="text-text-subtle text-xs">Every DSN above stops working.</p>
			</div>
			<Button onclick={() => (rotateOpen = true)} variant="destructive"
				>Rotate key</Button
			>
		</div>
		<div
			class="border-border flex items-center justify-between gap-6 border-b py-4"
		>
			<div class="flex min-w-0 flex-col gap-0.5">
				<p class="text-text font-semibold">
					Error tracking is {data.project.enabled ? "on" : "off"}
				</p>
				<p class="text-text-subtle text-xs">
					{data.project.enabled
						? "Turned off, new errors are refused and past ones stay."
						: "New errors are refused until it's back on."}
				</p>
			</div>
			<TrackingToggle enabled={data.project.enabled} {serviceId} />
		</div>
	</div>
</PageSection>

<form
	bind:this={rotateForm}
	action="{actions}?/rotateKey"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't rotate the key.",
			loading: "Rotating the key",
			success: "Key rotated. Redeploy services using the old DSN.",
		}),
	)}
></form>

<ConfirmDialog
	bind:open={rotateOpen}
	confirmLabel="Rotate key"
	description="Every DSN handed out so far stops working. Apps that get their variables from Homerun pick up the new one on their next deploy, anything set by hand needs it."
	onConfirm={() => rotateForm?.requestSubmit()}
	title="Rotate the DSN key?"
/>
