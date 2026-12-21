<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Container, GitBranch } from "@lucide/svelte";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { onMount } from "svelte";

	import { BUILTIN_BUILD_CACHE } from "#lib/build/cache.js";
	import { isBuildMethod } from "#lib/build/methods.js";
	import { buildServerPick } from "#lib/build/servers.js";
	import AdvancedDisclosure from "#lib/components/advanced-disclosure.svelte";
	import CheckBox from "#lib/components/check-box.svelte";
	import GitBuildFields from "#lib/components/git/build-fields.svelte";
	import GitSourceFields from "#lib/components/git/source-fields.svelte";
	import ImageCheckWarning from "#lib/components/image/check-warning.svelte";
	import ImageTagField from "#lib/components/image/tag-field.svelte";
	import PanelHeader from "#lib/components/panel-header.svelte";
	import RegistryFields from "#lib/components/registry-fields.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import StatusCheckPicker from "#lib/components/status/check-picker.svelte";
	import { isDeployed } from "#lib/service/state.js";
	import { settings } from "#lib/settings.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { visibleIn } from "#lib/ui/mode.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import VersionPanel from "./version-panel.svelte";
	import WatchPathsFields from "./watch-paths-fields.svelte";
	import WebhookPanel from "./webhook-panel.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Source`));

	const label = "block mb-1.5 text-sm font-medium text-text";
	const errorClass = "mt-1.5 text-xs text-red-500";

	function startingBuildServerPick(): string {
		if (svc.buildSource === "git") {
			return buildServerPick(svc);
		}
		const pick = data.defaultBuildServer;
		const isAny = pick === settings.docker.anyBuildServer;
		const isRegistered = data.buildServers.some((r) => r.id === pick);
		return isAny || isRegistered ? pick : "";
	}

	const buildDefaults = $derived({
		buildCacheRegistryId: svc.buildCacheBuiltin
			? BUILTIN_BUILD_CACHE
			: (svc.buildCacheRegistryId ?? ""),
		buildServer: startingBuildServerPick(),
		buildSource: svc.buildSource,
	});
	const gitDefaults = $derived({
		autoDeployOnPush: svc.autoDeployOnPush ? "on" : "",
		gitBakeFile: svc.gitBakeFile ?? "",
		gitBuildContext: svc.gitBuildContext ?? "",
		gitBuildMethod: svc.gitBuildMethod,
		gitBuildTarget: svc.gitBuildTarget ?? "",
		gitDockerfilePath: svc.gitDockerfilePath ?? "",
		gitIgnorePaths: svc.gitIgnorePaths.join("\n"),
		gitProviderId: svc.gitProviderId ?? "",
		gitRef: svc.gitRef ?? "main",
		gitRepo: svc.gitRepo ?? "",
		gitUrl: svc.gitUrl ?? "",
		gitWatchPaths: svc.gitWatchPaths.join("\n"),
	});
	const imageDefaults = $derived({
		image: svc.image,
		registryUrl: svc.registryUrl ?? "",
		registryUsername: svc.registryUsername ?? "",
		tag: svc.tag,
	});
	const values = $derived(
		(form?.values as Record<string, string> | undefined) ?? {
			...buildDefaults,
			...gitDefaults,
			...imageDefaults,
		},
	);
	let buildCacheRegistryId = $derived(values.buildCacheRegistryId ?? "");
	let buildServer = $derived(values.buildServer ?? "");
	const pickedServerName = $derived(
		data.buildServers.find((r) => r.id === buildServer)?.name,
	);
	const buildsAnywhere = $derived(
		buildServer === settings.docker.anyBuildServer || !data.buildOnHost,
	);
	const errors = $derived(form?.errors as Record<string, string[]> | undefined);

	let submitting = $state(false);
	let showRegistry = $derived(!!svc.registryUsername);
	let buildSource = $derived<"image" | "git">(
		(values.buildSource as "image" | "git" | undefined) ?? "image",
	);
	let image = $derived(values.image);
	let tag = $derived(values.tag);
	let registryUrl = $derived(values.registryUrl);
	let gitUrl = $derived(values.gitUrl);
	let gitRef = $derived(values.gitRef);
	let gitBuildMethod = $derived(
		isBuildMethod(values.gitBuildMethod) ? values.gitBuildMethod : "dockerfile",
	);
	let gitDockerfilePath = $derived(values.gitDockerfilePath ?? "");
	let gitBakeFile = $derived(values.gitBakeFile ?? "");
	let gitBuildTarget = $derived(values.gitBuildTarget ?? "");
	let gitBuildContext = $derived(values.gitBuildContext ?? "");
	let registryUsername = $derived(values.registryUsername ?? "");
	let gitProviderId = $derived(values.gitProviderId ?? "");
	let gitRepo = $derived(values.gitRepo ?? "");
	let autoDeployOnPush = $derived(values.autoDeployOnPush === "on");
	let reportGithub = $derived(
		form?.values
			? values.previewReportGithub === "on"
			: svc.previewReportGithub,
	);
	let gitPollEnabled = $derived(
		form?.values ? values.gitPollEnabled === "on" : svc.gitPollEnabled,
	);
</script>

<section class="panel rounded-md">
	<PanelHeader
		description="What gets deployed. Changes take effect on the next deploy."
		icon={Container}
		title="Source"
	>
		{#snippet trailing()}
			<SaveButton form="source-settings" pending={submitting} />
		{/snippet}
	</PanelHeader>

	<form
		id="source-settings"
		action="?/updateSource"
		class="space-y-5 p-5"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				action: isDeployed(svc)
					? {
							label: "Redeploy",
							onClick: () =>
								goto(
									resolve("/(protected)/services/[serviceId]", {
										serviceId: svc.id,
									}),
								),
						}
					: undefined,
				description: "Changes take effect on the next deploy.",
				error: "Check the form for errors.",
				loading: "Saving the source",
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
		<div>
			<div class={label}>Deploy from</div>
			<div class="flex gap-2">
				<button
					class="
            flex flex-1 items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium transition-all {buildSource ===
					'image'
						? 'border-accent bg-accent-light text-accent'
						: 'border-border text-text-muted hover:bg-surface-2'}
         "
					onclick={() => {
						buildSource = "image";
					}}
					type="button"
				>
					Docker image
				</button>
				<button
					class="
            flex flex-1 items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium transition-all {buildSource ===
					'git'
						? 'border-accent bg-accent-light text-accent'
						: 'border-border text-text-muted hover:bg-surface-2'}
         "
					onclick={() => {
						buildSource = "git";
					}}
					type="button"
				>
					<GitBranch class="size-4" />
					Git repository
				</button>
			</div>

			<input name="buildSource" type="hidden" value={buildSource} />

			<p class="text-text-subtle mt-1.5 text-xs">
				Switching this doesn't redeploy by itself : save, then redeploy from the
				Overview tab.
			</p>
		</div>

		{#if buildSource === "image"}
			<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<div class="sm:col-span-2">
					<label class={label} for="image">
						Image <span class="text-red-500">*</span>
					</label>
					<Input
						id="image"
						name="image"
						required
						type="text"
						bind:value={image}
					/>
					{#if errors?.image}
						<p class={errorClass}>{errors.image[0]}</p>
					{/if}
				</div>
				<div>
					<label class={label} for="tag">Tag</label>
					<ImageTagField
						{image}
						{registryUrl}
						{registryUsername}
						serviceId={svc.id}
						bind:tag
					/>
				</div>
			</div>

			<ImageCheckWarning
				{image}
				{registryUrl}
				registryUsername={svc.registryUsername ?? ""}
				{tag}
			/>
		{:else}
			<GitSourceFields
				{errorClass}
				{errors}
				labelClass={label}
				providers={data.connectedGitProviders}
				bind:autoDeployOnPush
				bind:gitProviderId
				bind:gitRef
				bind:gitRepo
				bind:gitUrl
			/>
			<WebhookPanel
				{autoDeployOnPush}
				{gitRef}
				labelClass={label}
				previewOf={data.previewOf}
				pushWebhook={data.pushWebhook}
				serviceId={svc.id}
				bind:gitPollEnabled
			/>
			{#if autoDeployOnPush}
				<WatchPathsFields
					{errorClass}
					{errors}
					ignore={values.gitIgnorePaths ?? ""}
					labelClass={label}
					watch={values.gitWatchPaths ?? ""}
				/>
			{/if}
			{#if !svc.previewParentId}
				<CheckBox
					helperText="Every deploy shows up on GitHub as a deployment with its outcome and URL: this service as production (or its environment's name), its canary and other environments under theirs, and each pull request preview under its own, with a comment on the pull request. Only for a repo picked from a connected GitHub provider whose app has the Pull requests and Deployments permissions."
					id="previewReportGithub"
					label="Report deployments to GitHub"
					name="previewReportGithub"
					bind:checked={reportGithub}
				/>
			{/if}
			<AdvancedDisclosure
				collapsible={!visibleIn(
					data.uiMode,
					"service/environments/source#build",
				)}
				description="Build method, cache and build server"
			>
				<GitBuildFields
					{errorClass}
					{errors}
					keepHiddenFields
					labelClass={label}
					registries={data.buildCacheRegistries}
					bind:gitBuildMethod
					bind:gitDockerfilePath
					bind:gitBakeFile
					bind:gitBuildTarget
					bind:gitBuildContext
					bind:buildCacheRegistryId
				/>
				<div>
					<label class={label} for="buildServer"> Build server </label>
					{#if data.buildServers.length === 0}
						<p class="text-xs text-text-muted">
							No build servers configured.

							<a class="text-accent underline" href={resolve("remote-hosts")}
								>Mark a remote host</a
							>

							as one to build there instead of the deploy target.
						</p>
					{:else}
						<SelectRoot
							name="buildServer"
							type="single"
							bind:value={buildServer}
						>
							<SelectTrigger id="buildServer">
								{#if pickedServerName}
									{pickedServerName}
								{:else if buildsAnywhere}
									Any free build server
								{:else}
									Build on deploy target
								{/if}
							</SelectTrigger>
							<SelectContent>
								{#if data.buildOnHost}
									<SelectItem label="Build on deploy target" value="" />
								{/if}
								<SelectItem
									label="Any free build server"
									value={settings.docker.anyBuildServer}
								/>
								{#each data.buildServers as host (host.id)}
									<SelectItem label={host.name} value={host.id} />
								{/each}
							</SelectContent>
						</SelectRoot>
						<p class="text-text-subtle mt-1.5 text-xs">
							"Any free build server" picks the least busy one with a free build
							slot each deploy{#if !data.buildOnHost}, and builds don't run on
								this host{/if}. With a build cache registry above, the built
							image is published there and pulled back onto this host. Without
							one it's streamed straight back from the build server instead.
						</p>
						{#if errors?.buildServer}
							<p class={errorClass}>{errors.buildServer[0]}</p>
						{/if}
					{/if}
				</div>
			</AdvancedDisclosure>
			<StatusCheckPicker
				enabled={svc.requireStatusChecks}
				error={errors?.requiredStatusChecks?.[0]}
				{gitRef}
				{gitUrl}
				labelClass={label}
				selected={svc.requiredStatusChecks}
			/>
		{/if}

		<RegistryFields
			class="border-border rounded-md border"
			compact
			labelClass={label}
			passwordPlaceholder="Leave blank to keep current"
			bind:open={showRegistry}
			bind:registryUrl
			bind:registryUsername
		/>
	</form>
</section>

{#if svc.buildSource === "image" && !svc.previewParentId}
	<div class="mt-5">
		<VersionPanel labelClass={label} service={svc} />
	</div>
{/if}
