<script lang="ts">
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import Mark from "#lib/components/mark.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { runtimeOptionsSummary } from "#lib/service/runtime.js";
	import { title } from "#lib/store/title.js";

	import DeployForm from "./deploy-form.svelte";

	const { data, form } = $props();

	onMount(() => title.set("Deploy a service"));

	const values = $derived(form?.values as Record<string, string> | undefined);
	const errors = $derived(form?.errors as Record<string, string[]> | undefined);
	const runtime = $derived(runtimeOptionsSummary(data.template));
</script>

<div class="page">
	<PageHeader
		description={data.template
			? `${data.template.name}, ready to go. Change what you want first.`
			: "One image, one name, one click."}
		title="Deploy a service"
	/>

	{#if data.templateHostAccessRefusal}
		<Alert variant="warning">{data.templateHostAccessRefusal}</Alert>
	{/if}

	{#key data.template?.id}
		<DeployForm
			{data}
			error={form?.error}
			{errors}
			templateId={data.template?.id ?? null}
			{values}
		/>
	{/key}

	{#if data.templateLinks.length > 0}
		<PageSection
			class="gap-3"
			description={data.stackId
				? "In the same stack."
				: "In a new stack, so they reach each other by name."}
			title="Deployed with it"
		>
			<ul>
				{#each data.templateLinks as link (link.alias)}
					<li class="border-border flex items-center gap-3 border-b py-3">
						<Mark icon={link.icon} name={link.name} />
						<span class="text-text font-semibold">{link.name}</span>
						<span class="text-text-subtle font-mono text-[0.8125rem]"
							>{link.alias}</span
						>
					</li>
				{/each}
			</ul>
		</PageSection>
	{/if}

	{#if runtime.length > 0}
		<PageSection
			class="gap-3"
			description="Change it later in the service's settings."
			title="Also set by the template"
		>
			<ul class="text-text-muted font-mono text-[0.8125rem]">
				{#each runtime as line (line)}
					<li class="border-border border-b py-3 wrap-anywhere">{line}</li>
				{/each}
			</ul>
		</PageSection>
	{/if}
</div>
