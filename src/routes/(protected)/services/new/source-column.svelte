<script lang="ts">
	import { Rocket } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { Spinner } from "@zedensix/ui/spinner";
	import { untrack } from "svelte";

	import Field from "#lib/components/delivery/field.svelte";
	import GitSourceFields from "#lib/components/git/source-fields.svelte";
	import ImageCheckWarning from "#lib/components/image/check-warning.svelte";

	import DetectedSummary from "./detected-summary.svelte";
	import { type ServiceDraft, splitReference } from "./draft.svelte";
	import { errorClass, label } from "./field-classes";
	import type { DeployData, FieldErrors } from "./types";

	interface Props {
		data: DeployData;
		draft: ServiceDraft;
		errors: FieldErrors;
		submitting: "create" | "createAndDeploy" | null;
	}

	const { data, draft, errors, submitting }: Props = $props();

	let reference = $state(
		untrack(() =>
			draft.image && draft.tag ? `${draft.image}:${draft.tag}` : draft.image,
		),
	);

	$effect(() => {
		const { image } = draft;
		const tag = draft.tag || "latest";
		untrack(() => {
			const typed = splitReference(reference);
			if (typed.image !== image || (typed.tag || "latest") !== tag) {
				reference = image ? `${image}:${tag}` : "";
			}
		});
	});

	function onReferenceInput() {
		const typed = splitReference(reference);
		draft.image = typed.image;
		draft.tag = typed.tag || "latest";
	}

	const stackLabel = $derived(draft.stack?.name ?? "No stack");
	const nameHint = $derived(
		draft.published
			? `Live at ${draft.hostname}`
			: `Internal only, other services reach it at ${draft.slug || "your-app"}`,
	);
</script>

<div class="flex min-w-0 flex-col gap-6">
	<input name="buildSource" type="hidden" value={draft.buildSource} />

	{#if draft.buildSource === "image"}
		<Field error={errors?.image?.[0]} for="image" label="Image">
			<Input
				class="font-mono text-[0.8125rem]"
				id="image"
				autocapitalize="none"
				oninput={onReferenceInput}
				placeholder="ghcr.io/acme/api:latest"
				required
				spellcheck={false}
				type="text"
				bind:value={reference}
			/>
			<input name="image" type="hidden" value={draft.image} />
			<ImageCheckWarning
				image={draft.image}
				registryUrl={draft.registryUrl}
				registryUsername={draft.registryUsername}
				tag={draft.tag}
			/>
		</Field>
	{:else}
		<GitSourceFields
			{errorClass}
			{errors}
			labelClass={label}
			providers={data.connectedGitProviders}
			bind:autoDeployOnPush={draft.autoDeployOnPush}
			bind:gitProviderId={draft.gitProviderId}
			bind:gitRef={draft.gitRef}
			bind:gitRepo={draft.gitRepo}
			bind:gitUrl={draft.gitUrl}
		/>
	{/if}

	<DetectedSummary {draft} />

	<Field
		error={errors?.name?.[0]}
		for="name"
		hint={draft.name || draft.slug ? nameHint : undefined}
		label="Name"
	>
		<Input
			id="name"
			name="name"
			placeholder="My API"
			required
			type="text"
			bind:value={draft.name}
		/>
	</Field>

	<Field for="stackId" label="Stack">
		<SelectRoot name="stackId" type="single" bind:value={draft.stackId}>
			<SelectTrigger class="w-full" id="stackId">{stackLabel}</SelectTrigger>
			<SelectContent>
				<SelectItem label="No stack" value="" />
				{#each data.stacks as stack (stack.id)}
					<SelectItem label={stack.name} value={stack.id} />
				{/each}
			</SelectContent>
		</SelectRoot>
	</Field>

	<div class="flex flex-wrap items-center gap-3">
		<Button
			disabled={submitting !== null}
			formaction="?/createAndDeploy"
			type="submit"
		>
			{#if submitting === "createAndDeploy"}
				<Spinner />
				Deploying…
			{:else}
				<Rocket class="size-4" />
				Deploy
			{/if}
		</Button>
		<Button
			class="text-text-muted"
			disabled={submitting !== null}
			formaction="?/create"
			type="submit"
			variant="ghost"
		>
			{#if submitting === "create"}
				<Spinner />
				Creating…
			{:else}
				Create without deploying
			{/if}
		</Button>
	</div>
</div>
