<script lang="ts">
	import { resolve } from "$app/paths";
	import { Input } from "@zedensix/ui/input";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import {
		MAX_RETAINED_IMAGES,
		MIN_RETAINED_IMAGES,
		RETAINED_REVISIONS,
	} from "#lib/deploy/revisions.js";
	import { getSetupStatus } from "#lib/remote/setup.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { saveToast } from "#lib/ui/toast.js";

	import BuildServers from "./build-servers.svelte";
	import ImageScanning from "./image-scanning.svelte";
	import Orchestration from "./orchestration.svelte";

	const { data } = $props();

	const setup = getSetupStatus();
	const issues = $derived(setup.current?.issuesByField ?? {});
</script>

<SettingsForm
	id="docker-connection"
	action="?/updateDocker"
	{@attach enhanced(saveToast("Docker settings"))}
>
	<SettingsHeading title="Docker" />
	<SettingsFields>
		<SettingsField
			for="dockerSocketPath"
			issue={issues.dockerSocketPath}
			label="Socket path"
		>
			<Input
				id="dockerSocketPath"
				name="dockerSocketPath"
				placeholder={data.envDefaults.dockerSocketPath}
				type="text"
				value={data.settings.dockerSocketPath ?? ""}
			/>
		</SettingsField>
		<SettingsField
			for="dockerNetworkName"
			hint="Traefik reaches your services over it"
			issue={issues.dockerNetworkName}
			label="Shared network"
		>
			<Input
				id="dockerNetworkName"
				name="dockerNetworkName"
				placeholder={data.envDefaults.dockerNetworkName}
				type="text"
				value={data.settings.dockerNetworkName ?? ""}
			/>
		</SettingsField>
	</SettingsFields>
</SettingsForm>

<Orchestration
	mode={data.settings.orchestrationMode ?? "standalone"}
	networkName={data.settings.dockerNetworkName ??
		data.envDefaults.dockerNetworkName}
	unavailableReason={data.swarmUnavailableReason}
/>

<BuildServers
	buildConcurrency={data.settings.buildConcurrency ?? 0}
	buildCpuLimit={data.settings.buildCpuLimit}
	buildMemoryLimitMb={data.settings.buildMemoryLimitMb}
	buildOnHost={data.settings.buildOnHost ?? true}
	defaultBuildServer={data.settings.defaultBuildServer ?? ""}
	hostBuildCpuLimit={data.settings.hostBuildCpuLimit}
	hostBuildMemoryLimitMb={data.settings.hostBuildMemoryLimitMb}
	hostCapacity={data.hostCapacity}
	servers={data.buildServers}
/>

<ImageScanning
	blockFixableOnly={data.settings.imageScanBlockFixableOnly ?? false}
	blockSeverity={data.settings.imageScanBlockSeverity ?? "off"}
	enabled={data.settings.imageScanEnabled ?? true}
	required={data.settings.imageScanRequired ?? false}
/>

<PageSection title="Kept images">
	{#snippet description()}
		Rolling back to one of them needs no rebuild and no pull.
		<a
			class="text-accent font-semibold hover:underline"
			href={resolve("docker-cleanup")}>Cleanup</a
		> skips them.
	{/snippet}
	<SettingsForm
		id="retained-images"
		action="?/updateRetainedImages"
		{@attach enhanced(saveToast("Retained images settings"))}
	>
		<SettingsFields>
			<SettingsField
				for="retainedImagesPerService"
				hint="Between {MIN_RETAINED_IMAGES} and {MAX_RETAINED_IMAGES}"
				label="Images kept per service"
			>
				<Input
					id="retainedImagesPerService"
					max={MAX_RETAINED_IMAGES}
					min={MIN_RETAINED_IMAGES}
					name="retainedImagesPerService"
					required
					type="number"
					value={data.settings.retainedImagesPerService ?? RETAINED_REVISIONS}
				/>
			</SettingsField>
			<div class="max-sm:hidden"></div>
		</SettingsFields>
	</SettingsForm>
</PageSection>
