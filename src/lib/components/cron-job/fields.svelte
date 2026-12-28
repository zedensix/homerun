<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";
	import { untrack } from "svelte";

	import CheckBox from "#lib/components/check-box.svelte";
	import CodeEditor from "#lib/components/code/editor.svelte";
	import CronJobFiles from "#lib/components/cron-job/files.svelte";
	import CronJobMounts from "#lib/components/cron-job/mounts.svelte";
	import EnvVarsEditor from "#lib/components/env/vars-editor.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsChoice from "#lib/components/settings/choice.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import {
		type CronJobFile,
		type CronJobKind,
		type CronJobMount,
		SCRIPT_RUNTIME_SPECS,
		SCRIPT_RUNTIMES,
		scriptPath,
		type ScriptRuntime,
	} from "#lib/cron/job-script.js";
	import { languageFor } from "#lib/ui/highlight.js";

	interface Option {
		id: string;
		name: string;
	}

	interface CronJobValues {
		command: string | null;
		dockerSocket: boolean;
		envVars: Record<string, string>;
		files: CronJobFile[];
		image: string | null;
		kind: CronJobKind;
		mounts: CronJobMount[];
		registryUrl: string | null;
		registryUsername: string | null;
		remoteHostId: string | null;
		runAsUser: string | null;
		runtime: ScriptRuntime | null;
		secretEnvKeys: string[];
		source: string | null;
		tag: string | null;
	}

	const {
		hostAccess,
		remoteHosts = [],
		values,
		volumes = [],
	}: {
		hostAccess: boolean;
		remoteHosts?: Option[];
		values: CronJobValues;
		volumes?: Option[];
	} = $props();

	const KINDS = $derived<{ hint: string; label: string; value: CronJobKind }[]>(
		[
			{
				hint: "A throwaway container from an image",
				label: "Container",
				value: "image",
			},
			{
				hint: "Your code, run on a runtime image",
				label: "Source code",
				value: "script",
			},
			...(hostAccess || values.kind === "exec"
				? [
						{
							hint: "A shell command on the Docker host itself",
							label: "Host command",
							value: "exec" as const,
						},
					]
				: []),
		],
	);

	let kind = $state<CronJobKind>(untrack(() => values.kind));
	let runtime = $state<ScriptRuntime>(untrack(() => values.runtime ?? "bun"));
	let source = $state(untrack(() => values.source ?? ""));
	let remoteHostId = $state(untrack(() => values.remoteHostId ?? ""));
	let showRegistry = $state(untrack(() => !!values.registryUsername));
</script>

<PageSection title="What it runs">
	<SettingsChoice
		label="Type"
		name="kind"
		options={KINDS}
		value={kind}
		onchange={(value) => {
			kind = KINDS.find((option) => option.value === value)?.value ?? kind;
		}}
	/>

	{#if kind === "script"}
		<div class="flex flex-col gap-1.5">
			<p class="text-text font-semibold">Source code</p>
			<CodeEditor
				aria-label="Source code"
				language={languageFor(scriptPath(runtime))}
				name="source"
				bind:value={source}
			/>
		</div>
	{/if}

	<Fields>
		{#if kind === "image"}
			<Field for="image" label="Image">
				<Input
					id="image"
					name="image"
					placeholder="postgres"
					type="text"
					value={values.image ?? ""}
				/>
			</Field>
			<Field for="tag" label="Tag">
				<Input
					id="tag"
					name="tag"
					placeholder="latest"
					type="text"
					value={values.tag ?? "latest"}
				/>
			</Field>
		{:else if kind === "script"}
			<Field for="runtime" label="Runtime">
				{#snippet hint()}
					Runs <code
						>{SCRIPT_RUNTIME_SPECS[runtime]
							.run(scriptPath(runtime))
							.join(" ")}</code
					>
					on <code>{SCRIPT_RUNTIME_SPECS[runtime].image}</code>.
				{/snippet}
				<Select.Root name="runtime" type="single" bind:value={runtime}>
					<Select.Trigger class="w-full" id="runtime">
						{SCRIPT_RUNTIME_SPECS[runtime].label}
					</Select.Trigger>
					<Select.Content>
						{#each SCRIPT_RUNTIMES as value (value)}
							<Select.Item label={SCRIPT_RUNTIME_SPECS[value].label} {value} />
						{/each}
					</Select.Content>
				</Select.Root>
			</Field>
		{/if}
		{#if kind !== "script"}
			<Field
				for="command"
				hint={kind === "exec"
					? "Runs through sh -c as root on the Docker host, outside every container."
					: "Empty runs the image's own. Quotes group arguments, a JSON array is taken as it is."}
				label="Command"
			>
				<Input
					id="command"
					name="command"
					placeholder={kind === "exec"
						? "/usr/local/bin/backup.sh"
						: "pg_dump -h db app"}
					type="text"
					value={values.command ?? ""}
				/>
			</Field>
		{/if}
		{#if kind !== "exec"}
			{#if remoteHosts.length > 0}
				<Field
					for="remoteHostId"
					hint="A host running the Homerun agent can't take one."
					label="Runs on"
				>
					<Select.Root
						name="remoteHostId"
						type="single"
						bind:value={remoteHostId}
					>
						<Select.Trigger class="w-full" id="remoteHostId">
							{remoteHosts.find((host) => host.id === remoteHostId)?.name ??
								"This server"}
						</Select.Trigger>
						<Select.Content>
							<Select.Item label="This server" value="" />
							{#each remoteHosts as host (host.id)}
								<Select.Item label={host.name} value={host.id} />
							{/each}
						</Select.Content>
					</Select.Root>
				</Field>
			{/if}
			<Field
				for="runAsUser"
				hint="uid, uid:gid, name or name:group. Empty uses the image's own."
				label="User"
			>
				<Input
					id="runAsUser"
					name="runAsUser"
					placeholder="12021"
					type="text"
					value={values.runAsUser ?? ""}
				/>
			</Field>
		{/if}
	</Fields>

	{#if kind !== "exec" && hostAccess}
		<div class="border-border border-t" data-slot="rows">
			<CheckBox
				checked={values.dockerSocket}
				helperText="Mounts /var/run/docker.sock, which is root on the host. Only users with write access to System can set it."
				id="dockerSocket"
				label="Docker socket"
				name="dockerSocket"
			/>
		</div>
	{/if}
</PageSection>

{#if kind === "image"}
	<PageSection title="Private registry">
		<SettingsToggles>
			<SettingsToggle
				id="showRegistry"
				hint="Sign in to pull the image."
				label="The image is private"
				bind:checked={showRegistry}
			/>
		</SettingsToggles>
		<div class={{ hidden: !showRegistry }}>
			<Fields>
				<Field for="registryUrl" label="Registry">
					<Input
						id="registryUrl"
						name="registryUrl"
						placeholder="ghcr.io"
						type="text"
						value={values.registryUrl ?? ""}
					/>
				</Field>
				<Field for="registryUsername" label="Username">
					<Input
						id="registryUsername"
						name="registryUsername"
						type="text"
						value={values.registryUsername ?? ""}
					/>
				</Field>
				<Field
					for="registryPassword"
					hint="Leave empty to keep the stored one."
					label="Password"
				>
					<Input
						id="registryPassword"
						name="registryPassword"
						type="password"
					/>
				</Field>
			</Fields>
		</div>
	</PageSection>
{/if}

<PageSection
	description="The lock hides a value here and from AI agents."
	title="Environment variables"
>
	<EnvVarsEditor
		envVars={values.envVars}
		secretEnvKeys={values.secretEnvKeys}
	/>
</PageSection>

{#if kind !== "exec"}
	<CronJobFiles files={values.files} />
	<CronJobMounts mounts={values.mounts} {volumes} />
{/if}
