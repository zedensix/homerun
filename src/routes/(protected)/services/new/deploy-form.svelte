<script lang="ts">
	import { tick, untrack } from "svelte";
	import { SvelteSet } from "svelte/reactivity";

	import Alert from "#lib/components/alert.svelte";
	import DeployTabs from "#lib/components/delivery/deploy-tabs.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import BuildRow from "./build-row.svelte";
	import { ServiceDraft } from "./draft.svelte";
	import EnvironmentRow from "./environment-row.svelte";
	import NetworkingRow from "./networking-row.svelte";
	import RuntimeRows from "./runtime-rows.svelte";
	import SourceColumn from "./source-column.svelte";
	import type { DeployData, FieldErrors, FieldValues } from "./types";
	import VolumesRow from "./volumes-row.svelte";

	interface Props {
		data: DeployData;
		error?: string;
		errors: FieldErrors;
		templateId: string | null;
		values: FieldValues;
	}

	const { data, error, errors, templateId, values }: Props = $props();

	const ROW_OF: Record<string, string> = {
		authRequired: "networking",
		command: "startup",
		containerPort: "networking",
		cpuLimit: "resources",
		domain: "networking",
		gitBuildTarget: "source",
		healthcheckCommand: "startup",
		memoryLimitMb: "resources",
		replicas: "resources",
		runAsUser: "startup",
		slug: "networking",
		volumes: "volumes",
	};
	const SHOWN_IN_PLACE = new Set([
		...Object.keys(ROW_OF),
		"gitUrl",
		"image",
		"name",
	]);

	const draft = new ServiceDraft(
		untrack(() => data),
		untrack(() => values),
	);
	const opened = new SvelteSet<string>();
	let submitting = $state<"create" | "createAndDeploy" | null>(null);

	$effect(() => {
		void draft.detected;
		void draft.buildSource;
		untrack(() => draft.applyDetected());
	});

	$effect(() => {
		for (const field of Object.keys(errors ?? {})) {
			const row = ROW_OF[field];
			if (row) {
				untrack(() => opened.add(row));
			}
		}
	});

	const otherErrors = $derived([
		...(error ? [error] : []),
		...Object.entries(errors ?? {}).flatMap(([field, messages]) =>
			SHOWN_IN_PLACE.has(field) ? [] : messages,
		),
	]);

	/** Unfolds the row holding a field the browser refuses, since it can't point at one that is hidden. */
	async function revealInvalid(event: Event) {
		const field = event.target as HTMLInputElement;
		const row = field.closest<HTMLElement>("[data-option]")?.dataset.option;
		if (!row || opened.has(row)) {
			return;
		}
		event.preventDefault();
		opened.add(row);
		await tick();
		field.focus();
	}
</script>

<DeployTabs
	active={draft.buildSource}
	onSelect={(source) => {
		draft.buildSource = source;
	}}
	stackId={draft.stackId}
/>

{#each otherErrors as message (message)}
	<Alert>{message}</Alert>
{/each}

<form
	action="?/create"
	class="grid grid-cols-[repeat(auto-fit,minmax(min(22.5rem,100%),1fr))] items-start gap-x-20 gap-y-10"
	method="POST"
	oninvalidcapture={revealInvalid}
	{@attach enhanced(
		enhanceToast({
			error: "Check the form for errors.",
			loading: "Creating the service",
			onSettled: () => {
				submitting = null;
			},
			onSubmit: ({ submitter }) => {
				submitting = (
					submitter as HTMLButtonElement | null
				)?.formAction.includes("createAndDeploy")
					? "createAndDeploy"
					: "create";
			},
			success: "Service created.",
		}),
	)}
>
	{#if templateId}
		<input name="templateId" type="hidden" value={templateId} />
	{/if}

	<SourceColumn {data} {draft} {errors} {submitting} />

	<div class="flex min-w-0 flex-col gap-2">
		<div class="flex flex-col gap-0.5">
			<h2 class="section-title">Already set for you</h2>
			<p class="text-text-muted">Open one only if the default is wrong.</p>
		</div>
		<ul>
			<NetworkingRow {draft} {errors} {opened} {values} />
			<EnvironmentRow {data} {draft} {opened} />
			<VolumesRow
				{draft}
				{errors}
				{opened}
				templateVolumes={data.template?.volumes ?? []}
				volumes={data.volumes}
			/>
			<RuntimeRows
				{draft}
				{errors}
				{opened}
				swarm={data.swarm}
				template={data.template}
				{values}
			/>
			<BuildRow {data} {draft} {errors} {opened} />
		</ul>
	</div>
</form>
