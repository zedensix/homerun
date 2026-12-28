<script lang="ts">
	import { resolve } from "$app/paths";
	import { ChevronRight } from "@lucide/svelte";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import {
		isDefaultSwarmPlacement,
		swarmPlacementFrom,
	} from "#lib/deploy/swarm-placement.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { visibleIn } from "#lib/ui/mode.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import PlacementFields from "./placement-fields.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);
	const swarm = $derived(data.orchestrationMode === "swarm");
	const placement = $derived(swarmPlacementFrom(svc.swarmPlacement));

	onMount(() => title.set(`${data.serviceLabel} · Resources`));

	const values = $derived(
		(form?.values as Record<string, string> | undefined) ?? {
			cpuLimit: svc.cpuLimit ?? "",
			memoryLimitMb: svc.memoryLimitMb ? String(svc.memoryLimitMb) : "",
			placementConstraints: placement.constraints.join("\n"),
			placementManager: placement.roles.includes("manager") ? "on" : "",
			placementPreferences: placement.preferences.join("\n"),
			placementWorker: placement.roles.includes("worker") ? "on" : "",
			replicas: String(svc.replicas ?? 1),
			scaleToZeroEnabled: svc.scaleToZeroMinutes ? "on" : "",
			scaleToZeroMinutes: String(svc.scaleToZeroMinutes ?? 15),
		},
	);
	const errors = $derived(form?.errors as Record<string, string[]> | undefined);

	let submitting = $state(false);
	let scaleToZero = $derived(values.scaleToZeroEnabled === "on");
</script>

<PageSection
	class="gap-7"
	description="Limits and replicas apply on the next deploy."
	title="Resources"
>
	<SettingsForm
		id="compute-settings"
		action="?/updateCompute"
		disabled={submitting}
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Saving the resources",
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
		<SettingsFields>
			<SettingsField
				error={errors?.cpuLimit?.[0]}
				for="cpuLimit"
				hint="In cores, 0.5 is half a core"
				label="CPU limit"
			>
				<Input
					id="cpuLimit"
					inputmode="decimal"
					name="cpuLimit"
					placeholder="No limit"
					type="text"
					value={values.cpuLimit}
				/>
			</SettingsField>
			<SettingsField
				error={errors?.memoryLimitMb?.[0]}
				for="memoryLimitMb"
				hint={data.memUsedMb === null
					? undefined
					: `Using ${Math.round(data.memUsedMb)} MB right now`}
				label="Memory limit (MB)"
			>
				<Input
					id="memoryLimitMb"
					min="1"
					name="memoryLimitMb"
					placeholder="No limit"
					type="number"
					value={values.memoryLimitMb}
				/>
			</SettingsField>
			<SettingsField
				error={errors?.replicas?.[0]}
				for="replicas"
				hint={swarm ? undefined : "More than one needs swarm mode"}
				label="Replicas"
			>
				<Input
					id="replicas"
					disabled={!swarm}
					min="0"
					name="replicas"
					type="number"
					value={swarm ? values.replicas : "1"}
				/>
			</SettingsField>
		</SettingsFields>

		{#if swarm}
			<PlacementFields
				collapsible={isDefaultSwarmPlacement(placement) &&
					!errors?.placementRoles &&
					!errors?.placementConstraints &&
					!errors?.placementPreferences}
				{errors}
				{values}
			/>
		{/if}

		<SettingsToggles>
			<SettingsToggle
				hint="Stop when idle, start again on the next request."
				id="scaleToZeroEnabled"
				label="Scale to zero"
				name="scaleToZeroEnabled"
				bind:checked={scaleToZero}
			/>
		</SettingsToggles>

		{#if scaleToZero}
			<SettingsFields>
				<SettingsField
					error={errors?.scaleToZeroMinutes?.[0]}
					for="scaleToZeroMinutes"
					hint={svc.sleepingSince
						? `Asleep since ${timeAgo(svc.sleepingSince)}`
						: undefined}
					label="Idle minutes before it stops"
				>
					<Input
						id="scaleToZeroMinutes"
						max="1440"
						min="1"
						name="scaleToZeroMinutes"
						type="number"
						value={values.scaleToZeroMinutes}
					/>
				</SettingsField>
				<p class="text-text-subtle self-center text-xs">
					The request that wakes it waits for it to start. Only requests through
					its domains count, so leave this off for a database, a worker or
					anything other services call.
				</p>
			</SettingsFields>
			{#if !data.errorPagesPublished}
				<Alert variant="warning">
					Nothing can wake the service yet, so it won't be put to sleep: set
					Traefik's dynamic config directory in Settings, Networking first.
				</Alert>
			{/if}
			{#if !svc.dnsResolvable}
				<Alert variant="warning">
					This service has no public domain, so no request could wake it: it
					won't be put to sleep.
				</Alert>
			{/if}
		{/if}
	</SettingsForm>

	{#if visibleIn(data.uiMode, "service/container/runtime")}
		<a
			class="bleed-row border-border flex items-center justify-between gap-6 border-t py-5"
			href={resolve("/(protected)/services/[serviceId]/container/runtime", {
				serviceId: svc.id,
			})}
		>
			<span class="flex min-w-0 flex-col gap-0.5">
				<span class="text-text font-semibold">Runtime</span>
				<span class="text-text-subtle text-xs"
					>Command, user, labels and host access.</span
				>
			</span>
			<ChevronRight class="text-text-subtle size-4 shrink-0" />
		</a>
	{/if}
</PageSection>
