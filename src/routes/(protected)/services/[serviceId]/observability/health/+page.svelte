<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import CheckBox from "#lib/components/check-box.svelte";
	import { errorClass, labelClass } from "#lib/components/form-styles.js";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { visibleIn } from "#lib/ui/mode.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import CurrentCheck from "./current-check.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);
	const applied = $derived(data.applied);

	onMount(() => title.set(`${data.serviceLabel} · Health`));

	const values = $derived(
		(form?.values as Record<string, string> | undefined) ?? {
			healthcheckCommand: svc.healthcheckCommand ?? "",
			healthcheckDisabled: svc.healthcheckDisabled ? "on" : "",
			healthcheckIntervalSeconds:
				svc.healthcheckIntervalSeconds?.toString() ?? "",
			healthcheckRetries: svc.healthcheckRetries?.toString() ?? "",
			healthcheckStartPeriodSeconds:
				svc.healthcheckStartPeriodSeconds?.toString() ?? "",
			healthcheckTimeoutSeconds:
				svc.healthcheckTimeoutSeconds?.toString() ?? "",
		},
	);
	const errors = $derived(form?.errors as Record<string, string[]> | undefined);

	let disabled = $derived(values.healthcheckDisabled === "on");
	const showSettings = $derived(
		visibleIn(data.uiMode, "service/observability/health#settings") ||
			Object.values(values).some(Boolean),
	);
	let submitting = $state(false);

	const source = $derived.by(() => {
		if (!applied) {
			return data.swarm
				? "It runs in a swarm, so its tasks' check isn't shown here."
				: "Nothing is running, so there's no check to show.";
		}
		if (!applied.test) {
			return "None. The container runs without a healthcheck.";
		}
		if (applied.generated) {
			return `Homerun waits for port ${svc.containerPort} to be listening.`;
		}
		return svc.healthcheckCommand
			? "The command set below."
			: "It comes with the image.";
	});

	const fields = $derived([
		{
			id: "healthcheckIntervalSeconds",
			label: "Check every (s)",
			min: 1,
			placeholder: data.defaults.intervalSeconds,
		},
		{
			id: "healthcheckTimeoutSeconds",
			label: "Give up after (s)",
			min: 1,
			placeholder: data.defaults.timeoutSeconds,
		},
		{
			id: "healthcheckRetries",
			label: "Unhealthy after (failures)",
			min: 1,
			placeholder: data.defaults.retries,
		},
		{
			id: "healthcheckStartPeriodSeconds",
			label: "Grace at start (s)",
			min: 0,
			placeholder: data.defaults.startPeriodSeconds,
		},
	] as const);
</script>

<CurrentCheck {applied} {source} />

{#if showSettings}
	<PageSection
		description="A blank field keeps the default. Changes apply on the next deploy."
		title="Healthcheck settings"
	>
		<form
			id="healthcheck-settings"
			action="?/updateHealth"
			class="flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Check the form for errors.",
					loading: "Saving healthcheck settings",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: "Saved. Redeploy to apply.",
				}),
			)}
		>
			<div class="flex flex-col gap-6 {disabled ? 'opacity-50' : ''}">
				<div>
					<label class={labelClass} for="healthcheckCommand">Command</label>
					<Input
						class="font-mono text-[0.8125rem]"
						id="healthcheckCommand"
						name="healthcheckCommand"
						placeholder="curl -fsS http://127.0.0.1:8080/health"
						type="text"
						value={values.healthcheckCommand}
					/>
					{#if errors?.healthcheckCommand}
						<p class={errorClass}>{errors.healthcheckCommand[0]}</p>
					{/if}
					<p class="text-text-subtle mt-1.5 text-xs">
						Runs in the container, exit 0 means healthy. A new version only gets
						traffic once it passes. Blank keeps the image's own check, or waits
						for the port.
					</p>
				</div>

				<div class="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
					{#each fields as field (field.id)}
						<div>
							<label class={labelClass} for={field.id}>{field.label}</label>
							<Input
								id={field.id}
								min={field.min}
								name={field.id}
								placeholder={String(field.placeholder)}
								type="number"
								value={values[field.id]}
							/>
							{#if errors?.[field.id]}
								<p class={errorClass}>{errors[field.id][0]}</p>
							{/if}
						</div>
					{/each}
				</div>
			</div>

			<div class="border-border border-t">
				<CheckBox
					helperText="For workers that don't listen on anything. Deploys stop waiting for an answer, and the image's own check is skipped."
					id="healthcheckDisabled"
					label="Turn off healthchecks"
					name="healthcheckDisabled"
					bind:checked={disabled}
				/>
			</div>
		</form>
		<div>
			<SaveButton form="healthcheck-settings" pending={submitting} />
		</div>
	</PageSection>
{/if}
