<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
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
	import {
		errorClass,
		labelClass as label,
	} from "#lib/components/form-styles.js";
	import GitBuildFields from "#lib/components/git/build-fields.svelte";
	import GitSourceFields from "#lib/components/git/source-fields.svelte";
	import ImageCheckWarning from "#lib/components/image/check-warning.svelte";
	import ImageTagField from "#lib/components/image/tag-field.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import RegistryFields from "#lib/components/registry-fields.svelte";
	import SettingsChoice from "#lib/components/service/settings/choice.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import StatusCheckPicker from "#lib/components/status/check-picker.svelte";
	import { isDeployed } from "#lib/service/state.js";
	import { settings } from "#lib/settings.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import VersionPanel from "./version-panel.svelte";
	import WatchPathsFields from "./watch-paths-fields.svelte";
	import WebhookPanel from "./webhook-panel.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Source`));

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
	let buildSource = $derived<string>(values.buildSource || "image");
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

<div class="flex flex-col gap-12">
	<PageSection
		class="gap-7"
		description="What gets deployed. Changes apply on the next deploy."
		title="Source"
	>
		<SettingsForm
			id="source-settings"
			action="?/updateSource"
			disabled={submitting}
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
			<SettingsChoice
				hint={buildSource === "git"
					? "Homerun clones the repository and builds it."
					: "Homerun pulls the image from its registry."}
				label="Deploy from"
				name="buildSource"
				options={[
					{ id: "image", label: "Docker image" },
					{ id: "git", label: "Git repository" },
				]}
				bind:value={buildSource}
			/>

			{#if buildSource === "image"}
				<SettingsFields>
					<SettingsField error={errors?.image?.[0]} for="image" label="Image">
						<Input
							id="image"
							name="image"
							required
							type="text"
							bind:value={image}
						/>
					</SettingsField>
					<SettingsField for="tag" label="Tag">
						<ImageTagField
							{image}
							{registryUrl}
							{registryUsername}
							serviceId={svc.id}
							bind:tag
						/>
					</SettingsField>
				</SettingsFields>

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
						helperText="Every deploy shows up there with its outcome and URL, previews also as a comment on their pull request. Needs a repository picked from a connected GitHub provider."
						id="previewReportGithub"
						label="Report deployments to GitHub"
						name="previewReportGithub"
						bind:checked={reportGithub}
					/>
				{/if}
				<AdvancedDisclosure
					collapsible={!errors?.gitBuildTarget && !errors?.buildServer}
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
					<SettingsField
						error={errors?.buildServer?.[0]}
						for="buildServer"
						label="Build server"
					>
						{#snippet hint()}
							{#if data.buildServers.length === 0}
								None yet.
								<a
									class="text-accent hover:underline"
									href={resolve("remote-hosts")}>Mark a remote host</a
								> as one to build there.
							{:else}
								"Any free build server" picks the least busy one on each deploy.
							{/if}
						{/snippet}
						{#if data.buildServers.length > 0}
							<SelectRoot
								name="buildServer"
								type="single"
								bind:value={buildServer}
							>
								<SelectTrigger class="w-full" id="buildServer">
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
						{/if}
					</SettingsField>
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
				passwordPlaceholder="Leave blank to keep current"
				bind:open={showRegistry}
				bind:registryUrl
				bind:registryUsername
			/>
		</SettingsForm>
	</PageSection>

	{#if svc.buildSource === "image" && !svc.previewParentId}
		<VersionPanel service={svc} />
	{/if}
</div>
