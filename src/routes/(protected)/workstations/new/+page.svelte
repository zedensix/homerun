<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import {
		Check,
		Code,
		GitBranch,
		Info,
		Lock,
		Package,
		Settings2,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";
	import { Spinner } from "@zedensix/ui/spinner";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import Stepper, {
		type StepperStep,
	} from "#lib/components/stepper/stepper.svelte";
	import WorkstationFields from "#lib/components/workstation/fields.svelte";
	import { workstationDomainOwner } from "#lib/remote/workstations.remote.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import { slugify } from "#lib/util/slug.js";
	import {
		DEFAULT_WORKSTATION_FIELDS,
		defaultWorkstationDomain,
		WORKSTATION_STEPS,
	} from "#lib/workstation/index.js";

	const { data, form } = $props();

	onMount(() => title.set("New workstation"));

	const STEP_ICONS = [Info, GitBranch, Code, Settings2, Package, Lock];
	const steps: StepperStep[] = WORKSTATION_STEPS.map((step, index) => ({
		...step,
		icon: STEP_ICONS[index],
	}));

	let activeStep = $state(0);
	let attempted = $state(false);
	let submitting = $state(false);
	let name = $state("");
	let domain = $state("");
	let checked = $state("");
	let debounce: ReturnType<typeof setTimeout> | undefined;

	const hostname = $derived(
		domain.trim().toLowerCase() ||
			defaultWorkstationDomain(slugify(name) || "workstation", data.baseDomain),
	);

	$effect(() => {
		const next = hostname;
		clearTimeout(debounce);
		debounce = setTimeout(() => {
			checked = next;
		}, 400);
		return () => clearTimeout(debounce);
	});

	const owner = $derived(checked ? workstationDomainOwner(checked) : null);

	const presetId = $derived(data.preset?.id ?? "");
	const picked = $derived(data.presets.find((p) => p.id === presetId));

	/** Only the first step has anything that must be filled in: a name, and a domain nothing else routes. */
	function canLeave(step: number): boolean {
		if (step !== 0) {
			return true;
		}
		attempted = true;
		return name.trim() !== "" && !owner?.current;
	}

	function pickPreset(id: string) {
		const base = resolve("workstations/new");
		void goto(id ? `${base}?preset=${encodeURIComponent(id)}` : base, {
			replace: true,
			reset: false,
		});
	}
</script>

<div class="page">
	<PageHeader
		description="A browser IDE whose home directory survives restarts. It starts as soon as it's created."
		title="New workstation"
	/>

	{#if form?.error}<Alert>{form.error}</Alert>{/if}

	{#if data.presets.length > 0}
		<Fields>
			<Field
				for="preset"
				hint={picked?.description ??
					"Fills in the form below. Change anything before you create it."}
				label="Start from a preset"
			>
				<Select.Root onValueChange={pickPreset} type="single" value={presetId}>
					<Select.Trigger class="w-full md:max-w-96" id="preset">
						{picked?.name ?? "No preset"}
					</Select.Trigger>
					<Select.Content>
						<Select.Item label="No preset" value="" />
						{#each data.presets as preset (preset.id)}
							<Select.Item label={preset.name} value={preset.id} />
						{/each}
					</Select.Content>
				</Select.Root>
			</Field>
		</Fields>
	{/if}

	<form
		action="?/create"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't create that workstation.",
				loading: "Creating the workstation",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Workstation created.",
			}),
		)}
	>
		<Stepper bind:activeStep onNext={canLeave} {steps}>
			{#key presetId}
				<WorkstationFields
					hosts={data.hosts}
					providers={data.gitProviders}
					step={activeStep}
					values={data.preset ?? DEFAULT_WORKSTATION_FIELDS}
					wall={data.wall}
				>
					<Field
						error={attempted && !name.trim() ? "Give it a name." : undefined}
						for="name"
						label="Name"
					>
						<Input
							id="name"
							name="name"
							placeholder="my-app dev"
							required
							type="text"
							bind:value={name}
						/>
					</Field>
					<Field
						error={owner?.current
							? `${checked} already belongs to ${owner.current}. Pick another one.`
							: undefined}
						for="domain"
						hint={owner?.current ? undefined : `Opens at ${hostname}.`}
						label="Domain"
					>
						<Input
							id="domain"
							name="domain"
							placeholder={defaultWorkstationDomain(
								slugify(name) || "workstation",
								data.baseDomain,
							)}
							type="text"
							bind:value={domain}
						/>
					</Field>
				</WorkstationFields>
			{/key}
			{#snippet finish()}
				<Button disabled={submitting || !!owner?.current} type="submit">
					{#if submitting}
						<Spinner />
					{:else}
						<Check class="size-4" />
					{/if}
					Create workstation
				</Button>
			{/snippet}
		</Stepper>
	</form>
</div>
