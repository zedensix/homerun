<script lang="ts">
	import { resolve } from "$app/paths";
	import { Download } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import CodeBlock from "#lib/components/code/block.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import IacScopePicker from "#lib/components/iac/scope-picker.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { PROVIDER_SOURCE } from "#lib/iac/generate.js";
	import { PULUMI_PACKAGE } from "#lib/iac/pulumi.js";
	import { IAC_TOOL_INFO, usesHttpBackend } from "#lib/iac/tools.js";

	const { data } = $props();

	let scope = $derived(data.scope || (data.project.scope ?? ""));
	let selectedPath = $state("");

	const tool = $derived(IAC_TOOL_INFO[data.project.tool]);
	const current = $derived(
		data.files?.find((file) => file.path === selectedPath) ??
			data.files?.find((file) => file.path.endsWith(".tf")) ??
			data.files?.[0] ??
			null,
	);
	const downloadHref = $derived(
		`${resolve("/(protected)/iac/[projectId]/download", {
			projectId: data.project.id,
		})}?${new URLSearchParams({ scope: data.scope })}`,
	);
</script>

<PageSection
	description="Every setting of a stack or a service, written so {tool.plan} adopts what already runs."
	title="Generate files"
>
	<form class="flex flex-wrap items-end gap-3" method="GET">
		<Field
			class="w-full sm:max-w-100"
			for="iac-generate-scope"
			label="Stack or service"
		>
			<IacScopePicker
				id="iac-generate-scope"
				name="scope"
				scopes={data.scopes}
				bind:value={scope}
			/>
		</Field>
		<Button disabled={!scope} type="submit">Generate</Button>
	</form>
</PageSection>

{#if data.files && current}
	<PageSection
		action={download}
		description={usesHttpBackend(data.project.tool)
			? `Unzip them, export an API key, then run ${tool.cli} init and ${tool.plan}.`
			: "Unzip them and follow the README inside."}
		title="{data.name}, {data.files.length} files"
	>
		<div
			class="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]"
		>
			<ul
				class="flex flex-row flex-wrap gap-0.5 md:flex-col"
				aria-label="Files"
			>
				{#each data.files as file (file.path)}
					<li>
						<button
							class="hover:bg-surface-2 min-h-8 w-full rounded-md px-3 text-left font-mono text-[0.8125rem] {file.path ===
							current.path
								? 'bg-surface-2 text-text'
								: 'text-text-muted'}"
							aria-current={file.path === current.path ? "true" : undefined}
							onclick={() => {
								selectedPath = file.path;
							}}
							type="button"
						>
							{file.path}
						</button>
					</li>
				{/each}
			</ul>
			<CodeBlock
				class="bg-side!"
				code={current.content}
				html={current.html}
				label={current.path}
			/>
		</div>
	</PageSection>
{/if}

<PageSection
	description={usesHttpBackend(data.project.tool)
		? `To start from scratch instead. The provider is ${PROVIDER_SOURCE}.`
		: `To start from scratch instead. Pulumi runs ${PROVIDER_SOURCE} as the ${PULUMI_PACKAGE} package.`}
	title="Provider"
>
	{#each data.snippets as snippet (snippet.id)}
		<div class="flex min-w-0 flex-col gap-1.5">
			<h3 class="text-text font-semibold">{snippet.title}</h3>
			<p class="text-text-subtle text-xs">{snippet.description}</p>
			<CodeBlock
				class="bg-side!"
				code={snippet.code}
				html={snippet.html}
				label={snippet.title}
			/>
		</div>
	{/each}
</PageSection>

{#snippet download()}
	<Button download href={downloadHref} variant="outline">
		<Download class="size-4" />
		Download .zip
	</Button>
{/snippet}
