<script lang="ts">
	import { resolve } from "$app/paths";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";

	import type { BuildCapacity } from "#lib/build/servers.js";
	import BuildLimitFields from "#lib/components/build/limit-fields.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { settings } from "#lib/settings.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { saveToast } from "#lib/ui/toast.js";

	interface Props {
		buildConcurrency: number;
		buildCpuLimit: number | null;
		buildMemoryLimitMb: number | null;
		buildOnHost: boolean;
		defaultBuildServer: string;
		hostBuildCpuLimit: number | null;
		hostBuildMemoryLimitMb: number | null;
		hostCapacity: BuildCapacity | null;
		servers: { id: string; name: string }[];
	}

	const {
		buildConcurrency,
		buildCpuLimit,
		buildMemoryLimitMb,
		buildOnHost,
		defaultBuildServer,
		hostBuildCpuLimit,
		hostBuildMemoryLimitMb,
		hostCapacity,
		servers,
	}: Props = $props();

	let defaultServer = $derived(defaultBuildServer);
	const defaultServerName = $derived(
		servers.find((s) => s.id === defaultServer)?.name,
	);
</script>

<PageSection title="Builds">
	{#snippet description()}
		Defaults for this server and your <a
			class="text-accent font-semibold hover:underline"
			href={resolve("remote-hosts")}>build servers</a
		>. A service and a build server can each set their own.
	{/snippet}
	<SettingsForm
		id="build-servers"
		action="?/updateBuildServers"
		{@attach enhanced(saveToast("Build server settings"))}
	>
		<SettingsFields>
			<SettingsField for="defaultBuildServer" label="New services build on">
				<SelectRoot
					name="defaultBuildServer"
					type="single"
					bind:value={defaultServer}
				>
					<SelectTrigger class="w-full" id="defaultBuildServer">
						{#if defaultServerName}
							{defaultServerName}
						{:else if defaultServer === settings.docker.anyBuildServer}
							Any free build server
						{:else}
							This host
						{/if}
					</SelectTrigger>
					<SelectContent>
						<SelectItem label="This host" value="" />
						<SelectItem
							label="Any free build server"
							value={settings.docker.anyBuildServer}
						/>
						{#each servers as server (server.id)}
							<SelectItem label={server.name} value={server.id} />
						{/each}
					</SelectContent>
				</SelectRoot>
			</SettingsField>
			<SettingsField
				for="buildConcurrency"
				hint="0 for no limit. Others wait for a free slot"
				label="Builds at once per server"
			>
				<Input
					id="buildConcurrency"
					max={settings.docker.maxBuildConcurrency}
					min={0}
					name="buildConcurrency"
					required
					type="number"
					value={buildConcurrency}
				/>
			</SettingsField>
		</SettingsFields>
		<fieldset class="flex min-w-0 flex-col gap-3">
			<legend class="text-text mb-3 font-semibold"
				>What builds may use on this host</legend
			>
			<BuildLimitFields
				capacity={hostCapacity}
				cpuLimit={hostBuildCpuLimit || null}
				cpuName="hostBuildCpuLimit"
				memoryLimitMb={hostBuildMemoryLimitMb || null}
				memoryName="hostBuildMemoryLimitGb"
			/>
			<p class="text-text-subtle text-xs">
				Shared by every build that runs at once. Memory is at least
				{settings.docker.minBuildMemoryLimitMb / 1024} GB, and a build that needs
				more fails. Buildpacks builds aren't capped.
			</p>
		</fieldset>
		<fieldset class="min-w-0">
			<legend class="text-text mb-3 font-semibold"
				>What builds may use on each build server</legend
			>
			<BuildLimitFields
				capacity={null}
				cpuLimit={buildCpuLimit || null}
				cpuName="buildCpuLimit"
				memoryLimitMb={buildMemoryLimitMb || null}
				memoryName="buildMemoryLimitGb"
			/>
		</fieldset>
		<SettingsToggles>
			<SettingsToggle
				checked={buildOnHost}
				hint="Off, builds go to the least busy build server. With none, they still run here"
				id="buildOnHost"
				label="Build on this host"
				name="buildOnHost"
			/>
		</SettingsToggles>
	</SettingsForm>
</PageSection>
