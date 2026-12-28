<script lang="ts">
	import type { SubmitFunction } from "$app/forms";
	import { Cpu, Globe, Mail, Network, Rocket, Server } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import BrandMark from "#lib/components/brand/mark.svelte";
	import Stepper, {
		type StepperStep,
	} from "#lib/components/stepper/stepper.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { ONBOARDING_FIELD_STEP } from "#lib/ui/onboarding-fields.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import CoreStep from "./core-step.svelte";
	import DnsStep from "./dns-step.svelte";
	import DockerStep from "./docker-step.svelte";
	import EmailStep from "./email-step.svelte";
	import ReviewStep from "./review-step.svelte";
	import { testConnection } from "./test-connection";
	import TraefikStep from "./traefik-step.svelte";
	import { type FieldErrors, OnboardingWizard } from "./wizard-state.svelte";

	const { data, form } = $props();

	onMount(() => title.set("Set up Homerun"));

	const wizard = new OnboardingWizard(() => ({ data, form }));

	const STEPS: StepperStep[] = [
		{
			description: "The address and base domain Homerun answers on.",
			icon: Globe,
			label: "Core",
		},
		{
			description: "How Homerun reaches the Docker daemon.",
			icon: Server,
			label: "Docker",
		},
		{
			description: "The proxy that routes traffic and issues TLS.",
			icon: Cpu,
			label: "Traefik",
		},
		{
			description: "How Homerun sends invites and alerts.",
			icon: Mail,
			label: "Email",
		},
		{
			description: "Automatic records for the domains you deploy.",
			icon: Network,
			label: "DNS",
		},
		{ description: "Check everything, then finish setup.", label: "Review" },
	];

	let activeStep = $state(0);
	let submitting = $state(false);

	let errors = $state<FieldErrors>({});
	let attempted = $state<Set<number>>(new Set());

	function showError(field: string): string | undefined {
		return attempted.has(ONBOARDING_FIELD_STEP[field] ?? 0)
			? errors[field]
			: undefined;
	}

	function setStepErrors(fields: string[], next: FieldErrors) {
		const merged = { ...errors };
		for (const f of fields) {
			delete merged[f];
		}
		Object.assign(merged, next);
		errors = merged;
	}

	// Index-aligned with STEPS (minus the fields-less Review step).
	const STEP_FIELDS: string[][] = [
		["baseDomain"],
		["dockerSocketPath", "dockerNetworkName"],
		["traefikEntrypoint", "traefikCertResolver"],
		["smtpHost", "smtpPort", "smtpUser", "smtpFrom"],
		[
			"cloudflareZoneId",
			"cloudflareApiToken",
			"pangolinApiBaseUrl",
			"pangolinOrgId",
			"pangolinMainSiteName",
			"pangolinApiToken",
			"pangolinNewtEndpoint",
			"pangolinNewtId",
			"pangolinNewtSecret",
		],
	];
	const STEP_VALIDATORS = [
		() => wizard.validateCore(),
		() => wizard.validateDocker(),
		() => wizard.validateTraefik(),
		() => wizard.validateSmtp(),
		() => wizard.validateDns(),
	];

	const finishToast = enhanceToast({
		error: "Check the form for errors.",
		loading: "Saving your setup",
		onFailure: (failure) => {
			applyServerErrors(
				(failure as { errors?: Record<string, string[]> } | undefined)?.errors,
			);
		},
		onSettled: () => {
			submitting = false;
		},
		onStart: () => {
			submitting = true;
		},
		success: "Setup complete.",
	});

	const submitWizard: SubmitFunction = (input) =>
		input.action.search.includes("/test")
			? testConnection(input)
			: finishToast(input);

	function validateStep(step: number): boolean {
		attempted.add(step);
		attempted = new Set(attempted);

		const next = STEP_VALIDATORS[step]?.() ?? {};
		setStepErrors(STEP_FIELDS[step] ?? [], next);
		return Object.keys(next).length === 0;
	}

	/** Maps a fail()'d field-error map back onto local state : jumps to the first offending step, same idea as services/new's simpler "jump to step 0" but to the actual step. */
	function applyServerErrors(failErrors: Record<string, string[]> | undefined) {
		if (!failErrors) {
			return;
		}
		const flat: FieldErrors = {};
		for (const [field, msgs] of Object.entries(failErrors)) {
			if (msgs?.[0]) {
				flat[field] = msgs[0];
			}
		}
		errors = { ...errors, ...flat };
		for (const field of Object.keys(flat)) {
			attempted.add(ONBOARDING_FIELD_STEP[field] ?? 0);
		}
		attempted = new Set(attempted);
		const [firstField] = Object.keys(flat);
		if (firstField) {
			activeStep = ONBOARDING_FIELD_STEP[firstField] ?? 0;
		}
	}
</script>

{#if data.waitingForAdmin}
	<div class="flex min-h-screen flex-col items-center justify-center p-6">
		<BrandMark class="mb-10" size="lg" />
		<div class="w-full max-w-md text-center">
			<h1
				class="text-text text-[1.75rem] leading-tight font-bold tracking-tight"
			>
				Almost there
			</h1>
			<p class="text-text-muted mt-2">
				An admin needs to finish setting up this instance before you can
				continue. Check back shortly.
			</p>
		</div>
	</div>
{:else}
	<div class="mx-auto w-full max-w-3xl p-6 md:p-10">
		<BrandMark class="mb-9" size="lg" />

		<div class="mb-8">
			<h1
				class="text-text text-[1.75rem] leading-tight font-bold tracking-tight"
			>
				Let's get this instance running
			</h1>
			<p class="text-text-muted mt-2">
				A few choices before the dashboard opens. You can change them all in
				Settings.
			</p>
		</div>

		{#if data.authSecretIsDefault}
			<Alert class="mb-8" title="Anyone could forge a session">
				The auth secret is still the built-in placeholder. Set
				<code>AUTH_SECRET</code> (<code>openssl rand -base64 32</code> makes one)
				and restart.
			</Alert>
		{/if}

		<form action="?/finish" method="POST" {@attach enhanced(submitWizard)}>
			<Stepper onNext={validateStep} steps={STEPS} bind:activeStep>
				<CoreStep hidden={activeStep !== 0} {showError} {wizard} />

				<DockerStep hidden={activeStep !== 1} {showError} {wizard} />

				<TraefikStep hidden={activeStep !== 2} {showError} {wizard} />

				<EmailStep hidden={activeStep !== 3} {showError} {wizard} />

				<DnsStep hidden={activeStep !== 4} {showError} {wizard} />

				<ReviewStep hidden={activeStep !== 5} {wizard} />

				{#snippet finish()}
					<Button disabled={submitting} type="submit">
						{#if submitting}
							<Spinner />
							Finishing…
						{:else}
							<Rocket class="size-4" />
							Finish setup
						{/if}
					</Button>
				{/snippet}
			</Stepper>
		</form>
	</div>
{/if}
