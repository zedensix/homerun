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

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { PULL_POLICIES } from "#lib/deploy/pull-policy.js";
	import { defaultHostname } from "#lib/service/domains.js";
	import { isDeployed } from "#lib/service/state.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import IdentitySection from "./identity-section.svelte";
	import StackRow from "./stack-row.svelte";
	import TemplateRow from "./template-row.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Settings`));

	const values = $derived(
		(form?.values as Record<string, string> | undefined) ?? {
			environmentName: svc.environmentName ?? "",
			name: svc.name,
			pullPolicy: svc.pullPolicy,
			restartPolicy: svc.restartPolicy,
			slug: svc.slug,
		},
	);
	const errors = $derived(form?.errors as Record<string, string[]> | undefined);

	let submitting = $state(false);

	const restartPolicyOptions: [string, string][] = [
		["unless-stopped", "Unless stopped"],
		["always", "Always"],
		["on-failure", "On failure"],
		["no", "Never"],
	];
	let restartPolicy = $derived(values.restartPolicy);
	const restartPolicyLabel = $derived(
		restartPolicyOptions.find(([val]) => val === restartPolicy)?.[1] ??
			"Unless stopped",
	);

	let pullPolicy = $derived(values.pullPolicy);
	const pullPolicyOption = $derived(
		PULL_POLICIES.find((opt) => opt.value === pullPolicy) ?? PULL_POLICIES[0],
	);
</script>

{#snippet slugHint()}
	{const host = $derived(
		defaultHostname(values.slug, data.stackSlug, data.serviceDomain),
	)}
	{#if svc.dnsResolvable && svc.networkMode !== "host" && svc.defaultDomainEnabled}
		Public at {host}
	{:else}
		Other services reach it at {values.slug}
	{/if}
{/snippet}

<div class="flex flex-col gap-12">
	<PageSection
		class="gap-7"
		description="Changes apply on the next deploy."
		title="General"
	>
		<SettingsForm
			id="service-settings"
			action="?/update"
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
					loading: "Saving the service",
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
			<SettingsFields>
				<SettingsField error={errors?.name?.[0]} for="name" label="Name">
					<Input
						id="name"
						name="name"
						required
						type="text"
						value={values.name}
					/>
				</SettingsField>
				<SettingsField
					error={errors?.slug?.[0]}
					for="slug"
					hint={slugHint}
					label="Slug"
				>
					<Input
						id="slug"
						maxlength={63}
						name="slug"
						pattern="[a-z0-9\-]+"
						required
						type="text"
						value={values.slug}
					/>
				</SettingsField>
			</SettingsFields>

			<SettingsFields>
				<SettingsField
					for="pullPolicy"
					hint={pullPolicyOption.description}
					label="Pull policy"
				>
					<SelectRoot name="pullPolicy" type="single" bind:value={pullPolicy}>
						<SelectTrigger class="w-full" id="pullPolicy">
							{pullPolicyOption.label}
						</SelectTrigger>
						<SelectContent>
							{#each PULL_POLICIES as option (option.value)}
								<SelectItem label={option.label} value={option.value} />
							{/each}
						</SelectContent>
					</SelectRoot>
				</SettingsField>
				<SettingsField for="restartPolicy" label="Restart policy">
					<SelectRoot
						name="restartPolicy"
						type="single"
						bind:value={restartPolicy}
					>
						<SelectTrigger class="w-full" id="restartPolicy">
							{restartPolicyLabel}
						</SelectTrigger>
						<SelectContent>
							{#each restartPolicyOptions as [val, lbl] (val)}
								<SelectItem label={lbl} value={val} />
							{/each}
						</SelectContent>
					</SelectRoot>
				</SettingsField>
				{#if !svc.previewParentId}
					<SettingsField
						error={errors?.environmentName?.[0]}
						for="environmentName"
						hint="What its deployments are recorded under, like staging"
						label="Environment"
					>
						<Input
							id="environmentName"
							maxlength={32}
							name="environmentName"
							placeholder="production"
							type="text"
							value={values.environmentName}
						/>
					</SettingsField>
				{/if}
			</SettingsFields>
		</SettingsForm>
	</PageSection>

	<IdentitySection icons={data.icons} {svc} />

	<PageSection title="Organize">
		<SettingsToggles>
			<StackRow stackId={svc.stackId} stacks={data.stacks} />
			<TemplateRow />
		</SettingsToggles>
	</PageSection>
</div>
