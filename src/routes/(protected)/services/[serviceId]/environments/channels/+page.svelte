<script lang="ts">
	import { resolve } from "$app/paths";
	import { Bird } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { Textarea } from "@zedensix/ui/textarea";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import CheckBox from "#lib/components/check-box.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import { labelClass } from "#lib/components/form-styles.js";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { canarySlug } from "#lib/deploy/release-channels.js";
	import { formatDotEnvValue } from "#lib/service/env-parse.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import WebhookNote from "../webhook-note.svelte";
	import ChannelsTable from "./channels-table.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);
	const channels = $derived(data.channels);

	onMount(() => title.set(`${data.serviceLabel} · Channels`));

	const values = $derived(
		(form && "values" in form
			? (form.values as Record<string, string>)
			: undefined) ?? {
			channelBranch: channels.branch ?? svc.gitRef ?? "main",
			channelCanaryDomain: channels.canaryDomain ?? "",
			channelEnvOverrides: Object.entries(channels.envOverrides)
				.map(([key, value]) => `${key}=${formatDotEnvValue(value)}`)
				.join("\n"),
			channelInheritEnv: channels.inheritEnv ? "on" : "",
			channelTagPattern: channels.tagPattern,
			channelsEnabled: channels.enabled ? "on" : "",
		},
	);

	let channelsEnabled = $derived(values.channelsEnabled === "on");
	let channelInheritEnv = $derived(values.channelInheritEnv === "on");
	let submitting = $state(false);

	const fields = $derived([
		{
			hint: "Every push to it deploys the canary.",
			id: "channelBranch",
			label: "Canary branch",
			placeholder: "main",
		},
		{
			hint: "A pushed tag that matches deploys this service. * matches anything.",
			id: "channelTagPattern",
			label: "Stable tag pattern",
			placeholder: "v*",
		},
		{
			hint: `Blank for ${data.defaultCanaryHostname}.`,
			id: "channelCanaryDomain",
			label: "Canary domain",
			placeholder: "canary.example.com",
		},
	] as const);
</script>

{#if svc.previewParentId}
	<EmptyState
		icon={Bird}
		subtitle="Release channels are managed on the service it belongs to."
		title="This is a preview or a canary"
	>
		<Button
			href={resolve("/(protected)/services/[serviceId]/environments/channels", {
				serviceId: svc.previewParentId,
			})}
			variant="outline">Open that service's channels</Button
		>
	</EmptyState>
{:else if svc.buildSource !== "git"}
	<EmptyState
		icon={Bird}
		subtitle="They deploy a repository's branches and tags, and this service runs an image."
		title="Channels need a git repository"
	/>
{:else}
	{#if channels.enabled}
		<ChannelsTable
			rows={[
				{
					environment: "stable",
					hostname: null,
					id: svc.id,
					name: svc.name,
					ref: channels.stableRef,
					status: svc.currentStatus,
				},
				{
					environment: "canary",
					hostname: channels.canary?.hostname ?? null,
					id: channels.canary?.id ?? null,
					name: channels.canary?.name ?? `${svc.name} (canary)`,
					ref: channels.canary?.gitRef ?? channels.branch,
					status: channels.canary?.status ?? null,
				},
			]}
		/>
	{/if}

	<PageSection class="gap-2" title="Channel settings">
		<form
			id="release-channels"
			action="?/updateChannels"
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the release channels.",
					loading: "Saving release channels",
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
			<CheckBox
				helperText="Pushes go to a copy named {canarySlug(
					svc.slug,
				)}, version tags to this service. Turning it off deletes the copy."
				id="channelsEnabled"
				label="Enable release channels"
				name="channelsEnabled"
				bind:checked={channelsEnabled}
			/>
			{#if form && "values" in form && "error" in form && form.error}
				<Alert>{form.error}</Alert>
			{/if}

			<div class="flex flex-col gap-6 {channelsEnabled ? '' : 'hidden'}">
				<div class="grid gap-6 md:grid-cols-3">
					{#each fields as field (field.id)}
						<div>
							<label class={labelClass} for={field.id}>{field.label}</label>
							<Input
								id={field.id}
								name={field.id}
								placeholder={field.placeholder}
								type="text"
								value={values[field.id]}
							/>
							<p class="text-text-subtle mt-1.5 text-xs">{field.hint}</p>
						</div>
					{/each}
				</div>
				<div>
					<label class={labelClass} for="channelEnvOverrides"
						>The canary's own variables</label
					>
					<Textarea
						class="font-mono text-[0.8125rem]"
						id="channelEnvOverrides"
						name="channelEnvOverrides"
						placeholder={"DATABASE_URL=postgres://app@db/app_canary\nFEATURE_FLAGS=canary"}
						rows={3}
						value={values.channelEnvOverrides}
					/>
					<p class="text-text-subtle mt-1.5 text-xs">
						One KEY=value a line, over what it copies. <code>{"{branch}"}</code>
						and <code>{"{slug}"}</code> are filled in. Changing them redeploys it.
					</p>
				</div>
				<div class="border-border border-t">
					<CheckBox
						helperText="This service's own hostnames in them point at the canary. Off, it only gets the variables above."
						id="channelInheritEnv"
						label="Copy this service's variables"
						name="channelInheritEnv"
						bind:checked={channelInheritEnv}
					/>
				</div>
				{#if data.pushWebhook}
					<WebhookNote
						missing="Tags don't reach Homerun yet, the branch is checked now and then."
						serviceId={svc.id}
						webhook={data.pushWebhook}
					/>
				{/if}
			</div>
		</form>
		<div class="pt-5">
			<SaveButton form="release-channels" pending={submitting} />
		</div>
	</PageSection>
{/if}
