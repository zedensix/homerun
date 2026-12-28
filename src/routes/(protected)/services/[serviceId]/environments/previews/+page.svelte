<script lang="ts">
	import { resolve } from "$app/paths";
	import { GitPullRequest } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import CheckBox from "#lib/components/check-box.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import LoginWallSection from "#lib/components/login-wall-section.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { formatDotEnvValue } from "#lib/service/env-parse.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import WebhookNote from "../webhook-note.svelte";
	import OpenPreviews from "./open-previews.svelte";
	import PreviewFields from "./preview-fields.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Previews`));

	const values = $derived(
		(form && "values" in form
			? (form.values as Record<string, string>)
			: undefined) ?? {
			previewBranchExclude: svc.previewBranchExclude.join("\n"),
			previewCopyVolumes: svc.previewCopyVolumes ? "on" : "",
			previewForks: svc.previewForks ? "on" : "",
			previewEnvOverrides: Object.entries(svc.previewEnvOverrides)
				.map(([key, value]) => `${key}=${formatDotEnvValue(value)}`)
				.join("\n"),
			previewInheritEnv: svc.previewInheritEnv ? "on" : "",
			previewUptimeEnabled: svc.previewUptimeEnabled ? "on" : "",
			previewBranchInclude: svc.previewBranchInclude.join("\n"),
			previewDefaultDomain: svc.previewDefaultDomain ? "on" : "",
			previewDomainTemplate: svc.previewDomainTemplate ?? "",
			previewsEnabled: svc.previewsEnabled ? "on" : "",
		},
	);
	const errors = $derived(
		form && "errors" in form
			? (form.errors as Record<string, string[]>)
			: undefined,
	);

	const isGit = $derived(svc.buildSource === "git");
	let previewsEnabled = $derived(values.previewsEnabled === "on");
	let submitting = $state(false);
</script>

{#if svc.previewParentId}
	<EmptyState
		icon={GitPullRequest}
		subtitle="Previews are managed on the service it previews."
		title="This is itself a preview"
	>
		<Button
			href={resolve("/(protected)/services/[serviceId]/environments/previews", {
				serviceId: svc.previewParentId,
			})}
			variant="outline">Open that service's previews</Button
		>
	</EmptyState>
{:else}
	{#if svc.previewsEnabled || data.previews.length > 0}
		<OpenPreviews
			canDeployOpen={svc.previewsEnabled && isGit}
			git={isGit}
			previews={data.previews}
			publicScheme={data.publicScheme}
		/>
	{/if}

	<PageSection class="gap-2" title="Preview settings">
		<form
			id="preview-settings"
			action="?/updatePreviews"
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Check the form for errors.",
					loading: "Saving preview settings",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: (result) => {
						const removed =
							(result as { filteredOut?: number } | undefined)?.filteredOut ??
							0;
						return removed > 0
							? `Saved. ${removed} preview${removed === 1 ? "" : "s"} no longer allowed removed.`
							: "Saved.";
					},
				}),
			)}
		>
			<CheckBox
				helperText={isGit
					? `Each pull request runs as ${svc.slug}-pr-<number>, redeployed on every push and removed when it closes.`
					: `Your CI runs homerun previews deploy for each pull request, and homerun previews delete when it closes.`}
				id="previewsEnabled"
				label="Enable pull request previews"
				name="previewsEnabled"
				bind:checked={previewsEnabled}
			/>
			{#if form && "error" in form && form.error}
				<Alert>{form.error}</Alert>
			{/if}
			<div class={previewsEnabled ? "" : "hidden"}>
				<PreviewFields
					defaultHostname={data.defaultPreviewHostname}
					{errors}
					git={isGit}
					{values}
				/>
			</div>
			{#if data.pushWebhook && previewsEnabled}
				<WebhookNote
					missing="Pull requests don't reach Homerun yet."
					serviceId={svc.id}
					webhook={data.pushWebhook}
				/>
			{/if}
		</form>
		<div class="pt-5">
			<SaveButton form="preview-settings" pending={submitting} />
		</div>
	</PageSection>

	<LoginWallSection
		action="?/updatePreviewAccess"
		authError={form && "authError" in form
			? (form.authError as string)
			: undefined}
		dashboardOrigin={data.dashboardOrigin}
		emailSignIn={data.emailSignIn}
		oauthProviders={data.oauthProviders}
		subject="previews"
		svc={{
			...data.previewAccess,
			dnsResolvable: svc.dnsResolvable,
			id: svc.id,
		}}
		title="Who can open previews"
		users={data.users}
	/>
{/if}
