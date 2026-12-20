<script lang="ts">
	import {
		Check,
		ClipboardCheck,
		Cpu,
		HardDrive,
		Network,
		Server,
		SlidersHorizontal,
	} from "@lucide/svelte";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import StepperMobileHeader from "#lib/components/stepper/mobile-header.svelte";
	import TemplateIcon from "#lib/components/template-icon.svelte";
	import type { DetectedConfig } from "#lib/image/config.js";
	import { runtimeOptionsSummary } from "#lib/service/runtime.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { visibleIn } from "#lib/ui/mode.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import { stackScopedSlug } from "#lib/util/slug.js";

	import BasicInfoStep, { slugify } from "./basic-info-step.svelte";
	import DraftPreview from "./draft-preview.svelte";
	import EnvironmentStep from "./environment-step.svelte";
	import NetworkingStep from "./networking-step.svelte";
	import ReviewStep from "./review-step.svelte";
	import RuntimeStep from "./runtime-step.svelte";
	import VolumesStep from "./volumes-step.svelte";
	import WizardNav from "./wizard-nav.svelte";

	const { data, form } = $props();

	onMount(() => {
		title.set("Deploy a Service");
	});

	const values = $derived(form?.values as Record<string, string> | undefined);
	const errors = $derived(form?.errors as Record<string, string[]> | undefined);
	// Flat list of every error message, so a field we forgot to render a
	// dedicated <p> for still surfaces instead of silently failing.
	const templateRuntime = $derived(runtimeOptionsSummary(data.template));
	const errorMessages = $derived(errors ? Object.values(errors).flat() : []);

	const STEPS = [
		{
			description: "Name it and pick the image or repository to run.",
			icon: Server,
			label: "Basic info",
		},
		{
			description: "The port it listens on and the domains that reach it.",
			icon: Network,
			label: "Networking",
		},
		{
			description: "Environment variables and secrets it starts with.",
			icon: SlidersHorizontal,
			label: "Environment",
		},
		{
			description: "Persistent storage that survives redeploys.",
			icon: HardDrive,
			label: "Volumes",
		},
		{
			description: "Restart policy, limits, command and healthcheck.",
			icon: Cpu,
			label: "Runtime",
		},
		{
			description: "Check everything, then create it.",
			icon: ClipboardCheck,
			label: "Review",
		},
	];
	// Every field lives in $state (not an uncontrolled `value={}`) so its
	// value survives a step being hidden : steps are hidden with a CSS
	// class, not {#if}, specifically so the DOM nodes (and their bound
	// state) never unmount between steps.
	let currentStep = $state(0);

	let slug = $derived(
		values?.slug ??
			(data.template
				? stackScopedSlug(data.stackSlug, slugify(data.template.name))
				: ""),
	);
	let image = $derived(values?.image ?? data.template?.image ?? "");
	let tag = $derived(values?.tag ?? data.template?.tag ?? "latest");
	let buildSource = $derived<"image" | "git">(
		values?.buildSource === "git" ? "git" : "image",
	);
	let detected = $state<DetectedConfig | null>(null);
	let formEl = $state<HTMLFormElement>();
	let submittingAction = $state<"create" | "createAndDeploy" | null>(null);

	function stepButtonClass(i: number): string {
		if (i === currentStep) {
			return "border-accent bg-accent-light text-accent";
		}
		if (i < currentStep) {
			return "border-border text-text bg-surface-2";
		}
		return "border-border text-text-muted";
	}
</script>

<div
	class="grid grid-cols-1 gap-8 p-5 md:p-8 lg:grid-cols-[14rem_minmax(0,1fr)] 2xl:grid-cols-[14rem_minmax(0,1fr)_18rem]"
>
	<div class="lg:sticky lg:top-0 lg:self-start">
		<h1 class="text-text text-xl font-semibold tracking-tight">
			Deploy a Service
		</h1>
		<p class="text-text-muted mt-1 text-sm">
			Point at an image, fill in the config, deploy.
		</p>
		<ol class="mt-6 hidden lg:block">
			{#each STEPS as step, i (step.label)}
				<li class="relative pb-1">
					{#if i < STEPS.length - 1}
						<span class="bg-border absolute top-8 bottom-0 left-4.25 w-px"
						></span>
					{/if}
					<button
						class="flex w-full items-start gap-3 rounded-lg px-1.5 py-1.5 text-left transition-colors {i ===
						currentStep
							? 'bg-accent-light'
							: 'hover:bg-surface-2'}"
						aria-current={i === currentStep ? "step" : undefined}
						onclick={() => {
							currentStep = i;
						}}
						type="button"
					>
						<span
							class="relative z-10 grid size-6 shrink-0 place-items-center rounded-full border text-xs {i ===
							currentStep
								? 'border-accent bg-accent text-white'
								: i < currentStep
									? 'border-emerald-500 bg-emerald-500 text-white'
									: 'border-border bg-surface text-text-muted'}"
						>
							{#if i < currentStep}
								<Check class="size-3" />
							{:else}
								{i + 1}
							{/if}
						</span>
						<span class="min-w-0 pt-0.5">
							<span
								class="block text-sm {i === currentStep
									? 'text-text font-semibold'
									: 'text-text-muted font-medium'}">{step.label}</span
							>
							{#if i === currentStep}
								<span class="text-text-subtle mt-0.5 block text-xs"
									>{step.description}</span
								>
							{/if}
						</span>
					</button>
				</li>
			{/each}
		</ol>
	</div>
	<div class="min-w-0 space-y-6">
		<div class="lg:hidden">
			<div class="flex items-center gap-1 max-sm:hidden">
				{#each STEPS as step, i (step.label)}
					<button
						class="flex flex-1 items-center gap-2 rounded-md border px-3 py-2 text-left text-sm font-medium transition-all {stepButtonClass(
							i,
						)}"
						onclick={() => {
							currentStep = i;
						}}
						type="button"
					>
						{step.label}
					</button>
				{/each}
			</div>
			<StepperMobileHeader
				activeStep={currentStep}
				onselect={(step) => {
					currentStep = step;
				}}
				reachableStep={STEPS.length - 1}
				steps={STEPS}
			/>
		</div>

		<form
			bind:this={formEl}
			action="?/create"
			class="space-y-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Check the form for errors.",
					loading: "Creating the service",
					onSubmit: ({ submitter }) => {
						submittingAction = (
							submitter as HTMLButtonElement | null
						)?.formAction.includes("createAndDeploy")
							? "createAndDeploy"
							: "create";
					},
					onFailure: () => {
						// The failing field could be on any step : jump back to the
						// first one so the top error banner and per-field messages are
						// actually visible, not stranded behind whatever step the user
						// happened to be on when they hit Create.
						currentStep = 0;
					},
					onSettled: () => {
						submittingAction = null;
					},
					success: "Service created.",
				}),
			)}
		>
			{#if data.stackId}
				<input name="stackId" type="hidden" value={data.stackId} />
			{/if}

			{#if data.template}
				<input name="templateId" type="hidden" value={data.template.id} />
				<div
					class="bg-accent/10 text-accent rounded-md px-4 py-3 text-sm font-medium"
				>
					Starting from the {data.template.name} template : review everything below
					(especially any placeholder passwords) before deploying.
					{#if templateRuntime.length > 0}
						<span class="text-text-muted mt-1 block text-xs font-normal">
							It also sets, editable later on the service's Runtime tab:
							{templateRuntime.join(" · ")}
						</span>
					{/if}
				</div>
				{#if data.templateHostAccessRefusal}
					<Alert variant="warning">{data.templateHostAccessRefusal}</Alert>
				{/if}
			{/if}

			{#if data.templateLinks.length > 0}
				<div class="rounded-md panel p-4 text-sm">
					<p class="font-medium text-text">
						{data.stackId
							? "This will also deploy, alongside this service in the stack:"
							: "This will also deploy, grouped in a new stack:"}
					</p>
					<ul class="mt-2 space-y-1.5">
						{#each data.templateLinks as link (link.alias)}
							<li class="flex items-center gap-2 text-text-muted">
								<TemplateIcon category={null} class="size-4" icon={link.icon} />
								{link.name}
								<span class="text-text-subtle">({link.alias})</span>
							</li>
						{/each}
					</ul>
				</div>
			{/if}

			{#if errorMessages.length > 0}
				<Alert title="Couldn't create the service:">
					<ul class="ml-4 list-disc">
						{#each errorMessages as msg}
							<li>{msg}</li>
						{/each}
					</ul>
				</Alert>
			{/if}

			<div class="flex flex-col gap-6 sm:min-h-136">
				<div class="flex-1 space-y-6">
					<BasicInfoStep
						{data}
						bind:buildSource
						{errors}
						hidden={currentStep !== 0}
						{values}
						bind:detected
						bind:image
						bind:slug
						bind:tag
					/>
					<NetworkingStep
						{data}
						{detected}
						{errors}
						hidden={currentStep !== 1}
						{image}
						{slug}
						{values}
					/>
					<EnvironmentStep {data} {detected} hidden={currentStep !== 2} />
					<VolumesStep
						{detected}
						{errors}
						hidden={currentStep !== 3}
						{image}
						{slug}
						{tag}
						templateVolumes={data.template?.volumes ?? []}
						volumes={data.volumes}
					/>
					<RuntimeStep
						{buildSource}
						collapsible={!visibleIn(data.uiMode, "services/new#compute") &&
							!errors?.cpuLimit &&
							!errors?.memoryLimitMb &&
							!errors?.command &&
							!errors?.runAsUser &&
							!errors?.replicas}
						{detected}
						{errors}
						hidden={currentStep !== 4}
						swarm={data.swarm}
						template={data.template}
						{values}
					/>
					<ReviewStep
						form={formEl}
						hidden={currentStep !== 5}
						onedit={(step) => {
							currentStep = step;
						}}
						serviceDomain={data.serviceDomain}
						stackSlug={data.stackSlug}
						volumes={data.volumes}
					/>
				</div>

				<WizardNav
					stepCount={STEPS.length}
					{submittingAction}
					bind:currentStep
				/>
			</div>
		</form>
	</div>
	<div class="hidden 2xl:block">
		<div class="sticky top-0">
			<DraftPreview
				{buildSource}
				{detected}
				{image}
				serviceDomain={data.serviceDomain}
				{slug}
				stackSlug={data.stackSlug}
				{tag}
			/>
		</div>
	</div>
</div>
