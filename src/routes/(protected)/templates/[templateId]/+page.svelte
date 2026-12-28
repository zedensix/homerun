<script lang="ts">
	import { resolve } from "$app/paths";
	import { Rocket } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import Fact from "#lib/components/delivery/fact.svelte";
	import Mark from "#lib/components/mark.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { getTemplateRepo } from "#lib/remote/template-repo.remote.js";
	import { runtimeOptionsSummary } from "#lib/service/runtime.js";
	import { title } from "#lib/store/title.js";
	import { templateCategoryLabel } from "#lib/template/categories.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();
	const tmpl = $derived(data.template);

	let deploying = $state(false);
	const runtime = $derived(runtimeOptionsSummary(tmpl));
	const variables = $derived(Object.entries(tmpl.envVars ?? {}));

	onMount(() => title.set(tmpl.name));

	const configureHref = $derived(
		`${resolve("services/new")}?templateId=${tmpl.id}${data.stack ? `&stackId=${data.stack.id}` : ""}`,
	);
</script>

<div class="page">
	<PageHeader description={tmpl.description ?? undefined} title={tmpl.name}>
		{#snippet actions()}
			<Button href={configureHref} variant="outline">Change it first</Button>
			<form
				action="?/quickDeploy"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't prepare deployment.",
						loading: `Preparing "${tmpl.name}" for deployment`,
						onSettled: () => {
							deploying = false;
						},
						onStart: () => {
							deploying = true;
						},
						success: `"${tmpl.name}" deploying.`,
					}),
				)}
			>
				{#if data.stack}
					<input name="stackId" type="hidden" value={data.stack.id} />
				{/if}
				<Button
					disabled={deploying || data.hostAccessRefusal !== null}
					type="submit"
				>
					{#if deploying}
						<Spinner />
						Deploying…
					{:else}
						<Rocket class="size-4" />
						Deploy
					{/if}
				</Button>
			</form>
		{/snippet}
	</PageHeader>

	{#if data.hostAccessRefusal}
		<Alert variant="warning">{data.hostAccessRefusal}</Alert>
	{/if}

	<PageSection class="gap-3" title="What it runs">
		<dl>
			<Fact label="Image">
				<span class="font-mono text-[0.8125rem] wrap-anywhere"
					>{tmpl.image}:{tmpl.tag}</span
				>
			</Fact>
			<Fact label="Port">{tmpl.containerPort}</Fact>
			{#if tmpl.publishedPorts.length > 0}
				<Fact label="Ports opened on the server">
					<span class="font-mono text-[0.8125rem]"
						>{tmpl.publishedPorts
							.map((p) => `${p.hostPort}:${p.containerPort}/${p.protocol}`)
							.join(", ")}</span
					>
				</Fact>
			{/if}
			{#if tmpl.cpuLimit}
				<Fact label="CPU limit">{tmpl.cpuLimit}</Fact>
			{/if}
			{#if tmpl.memoryLimitMb}
				<Fact label="Memory limit">{tmpl.memoryLimitMb} MB</Fact>
			{/if}
			{#if tmpl.category}
				<Fact label="Category">{templateCategoryLabel(tmpl.category)}</Fact>
			{/if}
			{#if tmpl.tags.length > 0}
				<Fact label="Tags">{tmpl.tags.join(", ")}</Fact>
			{/if}
			{#if tmpl.websiteUrl}
				<Fact label="Website">
					<a
						class="text-accent wrap-anywhere hover:underline"
						href={tmpl.websiteUrl}
						rel="noopener noreferrer"
						target="_blank">{tmpl.websiteUrl.replace(/^https?:\/\//, "")}</a
					>
				</Fact>
			{/if}
			{#if tmpl.sourceUrl}
				<Fact label="Source code">
					<a
						class="text-accent wrap-anywhere hover:underline"
						href={tmpl.sourceUrl}
						rel="noopener noreferrer"
						target="_blank">{tmpl.sourceUrl.replace(/^https?:\/\//, "")}</a
					>
				</Fact>
			{/if}
		</dl>
	</PageSection>

	{#if data.links.length > 0}
		<PageSection
			description="They share a stack and reach each other by the internal name."
			title="Deployed with it"
		>
			<TableFrame label="Deployed with it" minWidth="30rem">
				<thead>
					<tr>
						<th class="w-1/2" scope="col">Service</th>
						<th class="w-1/2" scope="col">Internal name</th>
					</tr>
				</thead>
				<tbody>
					{#each data.links as link (link.alias)}
						<tr data-row>
							<th scope="row">
								<TableName detail="{link.image}:{link.tag}" name={link.name}>
									{#snippet mark()}
										<Mark icon={link.icon} name={link.name} />
									{/snippet}
								</TableName>
							</th>
							<td class="font-mono text-[0.8125rem]">{link.alias}</td>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
		</PageSection>
	{/if}

	{#if variables.length > 0}
		<PageSection title="Environment variables">
			<TableFrame label="Environment variables" minWidth="30rem">
				<thead>
					<tr>
						<th class="w-2/5" scope="col">Name</th>
						<th class="w-3/5" scope="col">Value</th>
					</tr>
				</thead>
				<tbody>
					{#each variables as [key, value] (key)}
						<tr data-row>
							<th
								class="text-text font-mono text-[0.8125rem] wrap-anywhere"
								scope="row">{key}</th
							>
							<td class="font-mono text-[0.8125rem] wrap-anywhere">{value}</td>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
		</PageSection>
	{/if}

	{#if runtime.length > 0}
		<PageSection class="gap-3" title="How it starts">
			<ul class="text-text-muted font-mono text-[0.8125rem]">
				{#each runtime as line (line)}
					<li class="border-border border-b py-3 wrap-anywhere">{line}</li>
				{/each}
			</ul>
		</PageSection>
	{/if}

	{#if tmpl.sourceUrl}
		{#await getTemplateRepo(tmpl.id) then repo}
			{#if repo}
				<PageSection class="gap-3" title="Repository">
					<dl>
						{#if repo.stars !== null}
							<Fact label="Stars">{repo.stars.toLocaleString()}</Fact>
						{/if}
						{#if repo.pushedAt}
							<Fact label="Last push">{timeAgo(repo.pushedAt)}</Fact>
						{/if}
						{#if repo.latestReleaseTag}
							<Fact label="Latest release"
								>{repo.latestReleaseTag}{repo.latestReleasePublishedAt
									? `, ${timeAgo(repo.latestReleasePublishedAt)}`
									: ""}</Fact
							>
						{/if}
					</dl>
				</PageSection>

				{#if repo.readmeHtml}
					<PageSection title="Readme">
						<div class="readme text-text min-w-0">
							{@html repo.readmeHtml}
						</div>
					</PageSection>
				{/if}
			{/if}
		{/await}
	{/if}
</div>

<style>
	.readme :global(h1),
	.readme :global(h2),
	.readme :global(h3) {
		margin-top: 1.5em;
		margin-bottom: 0.5em;
		font-weight: 600;
	}
	.readme :global(p),
	.readme :global(ul),
	.readme :global(ol),
	.readme :global(pre),
	.readme :global(blockquote),
	.readme :global(table) {
		margin-bottom: 1em;
	}
	.readme :global(ul),
	.readme :global(ol) {
		padding-left: 1.5em;
	}
	.readme :global(code) {
		background: var(--color-surface-2);
		border-radius: 0.25em;
		padding: 0.15em 0.4em;
		font-size: 0.85em;
	}
	.readme :global(pre) {
		background: var(--color-surface-2);
		border-radius: 0.5em;
		padding: 1em;
		overflow-x: auto;
	}
	.readme :global(pre code) {
		background: none;
		padding: 0;
	}
	.readme :global(img) {
		max-width: 100%;
	}
	.readme :global(a) {
		color: var(--color-accent);
		text-decoration: underline;
	}
	.readme :global(blockquote) {
		border-left: 3px solid var(--color-border);
		padding-left: 1em;
		color: var(--color-text-muted);
	}
	.readme :global(table) {
		border-collapse: collapse;
		width: 100%;
	}
	.readme :global(th),
	.readme :global(td) {
		border: 1px solid var(--color-border);
		padding: 0.5em 0.75em;
		text-align: left;
	}
</style>
