<script lang="ts">
	import { Textarea } from "@zedensix/ui/textarea";
	import { onMount } from "svelte";

	import EnvVarsEditor from "#lib/components/env/vars-editor.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import LinkedServices from "./linked-services.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Environment`));

	let submitting = $state(false);
	let savingEnvFiles = $state(false);
</script>

{#snippet filesDescription()}
	<code>.env</code> files on this host, read at every deploy. The variables above
	win over them, and one that can't be read fails the deploy.
{/snippet}

<div class="flex flex-col gap-12">
	<PageSection
		class="gap-7"
		description="Changes apply on the next deploy."
		title="Environment variables"
	>
		<SettingsForm
			id="env-vars"
			action="?/update"
			disabled={submitting}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save.",
					loading: "Saving environment variables",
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
			<div class="flex flex-col gap-2.5">
				<EnvVarsEditor
					buildEnvKeys={svc.buildSource === "git"
						? svc.buildEnvKeys
						: undefined}
					envVars={svc.envVars ?? {}}
					secretEnvKeys={svc.secretEnvKeys}
				/>
				<p class="text-text-subtle mt-1 text-xs">
					The lock hides a value here and from AI agents.
					{#if svc.buildSource === "git"}
						The hammer also passes it to the build, a Dockerfile reads it with
						<code>ARG</code>.
					{/if}
				</p>
			</div>
		</SettingsForm>
	</PageSection>

	<PageSection class="gap-7" description={filesDescription} title="Env files">
		{#if data.hostAccess}
			<SettingsForm
				id="env-files"
				action="?/updateEnvFiles"
				disabled={savingEnvFiles}
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't save the env files.",
						loading: "Saving env files",
						onSettled: () => {
							savingEnvFiles = false;
						},
						onStart: () => {
							savingEnvFiles = true;
						},
						success: "Saved.",
					}),
				)}
			>
				<SettingsField
					error={form?.envFilesError}
					for="envFiles"
					hint="One absolute path per line, a later file wins over an earlier one"
					label="Paths"
				>
					<Textarea
						class="min-h-20 font-mono"
						id="envFiles"
						name="envFiles"
						placeholder="/opt/my-app/.env"
						value={(svc.envFiles ?? []).join("\n")}
					/>
				</SettingsField>
			</SettingsForm>
		{:else}
			<div class="flex flex-col gap-1.5">
				{#each svc.envFiles ?? [] as path (path)}
					<code class="text-text">{path}</code>
				{:else}
					<p>No env files.</p>
				{/each}
				<p class="text-text-subtle text-xs">
					Changing them needs write access to System, since they're read from
					the host.
				</p>
			</div>
		{/if}
	</PageSection>

	<LinkedServices
		dependsOn={data.dependsOn}
		name={svc.name}
		serviceId={svc.id}
		usedBy={data.usedBy}
	/>
</div>
