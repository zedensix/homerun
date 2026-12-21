<script lang="ts">
	import { resolve } from "$app/paths";
	import {
		ExternalLink,
		GitBranch,
		GitCommitHorizontal,
		GlobeIcon,
		Rocket,
		SettingsIcon,
		Star,
		Tag,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import TemplateIcon from "#lib/components/template-icon.svelte";
	import { getTemplateRepo } from "#lib/remote/template-repo.remote.js";
	import { runtimeOptionsSummary } from "#lib/service/runtime.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();
	const tmpl = $derived(data.template);

	let deploying = $state(false);
	const runtime = $derived(runtimeOptionsSummary(tmpl));

	onMount(() => title.set(tmpl.name));

	const configureHref = $derived(
		`${resolve("services/new")}?templateId=${tmpl.id}${data.stack ? `&stackId=${data.stack.id}` : ""}`,
	);
</script>

<div class="space-y-6 p-6 md:p-8">
	<div class="flex flex-wrap items-start justify-between gap-4">
		<div class="flex items-center gap-4">
			<TemplateIcon category={tmpl.category} class="size-14" icon={tmpl.icon} />
			<div>
				<h1 class="text-text text-lg font-semibold tracking-tight">
					{tmpl.name}
				</h1>
				<p class="text-sm text-text-muted">
					{tmpl.image}:{tmpl.tag}
				</p>
			</div>
		</div>
		<div class="flex gap-2">
			<form
				action="?/quickDeploy"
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
				method="POST"
			>
				{#if data.stack}
					<input name="stackId" type="hidden" value={data.stack.id} />
				{/if}
				<Button
					disabled={deploying || data.hostAccessRefusal !== null}
					size="sm"
					type="submit"
				>
					{#if deploying}
						<Spinner />
						Deploying…
					{:else}
						<Rocket class="size-3.5" />
						Quick Deploy
					{/if}
				</Button>
			</form>
			<Button href={configureHref} size="sm" variant="outline">
				<SettingsIcon class="size-3.5" />
				Configure
			</Button>
		</div>
	</div>

	{#if data.hostAccessRefusal}
		<Alert variant="warning">{data.hostAccessRefusal}</Alert>
	{/if}

	{#if tmpl.description}
		<p class="max-w-2xl text-sm text-text-muted">{tmpl.description}</p>
	{/if}

	{#if tmpl.sourceUrl || tmpl.websiteUrl}
		<div class="flex flex-wrap gap-3">
			{#if tmpl.sourceUrl}
				<a
					class="inline-flex items-center gap-1.5 rounded-lg panel px-3 py-1.5 text-sm text-text hover:bg-surface-2"
					href={tmpl.sourceUrl}
					rel="noopener noreferrer"
					target="_blank"
				>
					<GitBranch class="size-3.5" />
					Source code
					<ExternalLink class="size-2.5 self-start" />
				</a>
			{/if}
			{#if tmpl.websiteUrl}
				<a
					class="inline-flex items-center gap-1.5 rounded-lg panel px-3 py-1.5 text-sm text-text hover:bg-surface-2"
					href={tmpl.websiteUrl}
					rel="noopener noreferrer"
					target="_blank"
				>
					<GlobeIcon class="size-3.5" />
					Website
					<ExternalLink class="size-2.5 self-start" />
				</a>
			{/if}
		</div>
	{/if}

	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
		<div class="rounded-md panel p-5">
			<h2
				class="mb-3 text-xs font-semibold tracking-widest text-text-subtle uppercase"
			>
				Container
			</h2>
			<dl class="space-y-2 text-sm">
				<div class="flex justify-between gap-4">
					<dt class="text-text-muted">Port</dt>
					<dd class="text-text">{tmpl.containerPort}</dd>
				</div>
				{#if tmpl.publishedPorts.length > 0}
					<div class="flex justify-between gap-4">
						<dt class="text-text-muted">Published</dt>
						<dd class="text-text font-mono text-xs">
							{tmpl.publishedPorts
								.map((p) => `${p.hostPort}:${p.containerPort}/${p.protocol}`)
								.join(" · ")}
						</dd>
					</div>
				{/if}
				{#if tmpl.category}
					<div class="flex justify-between gap-4 capitalize">
						<dt class="text-text-muted">Category</dt>
						<dd class="text-text">{tmpl.category}</dd>
					</div>
				{/if}
				{#if tmpl.tags.length > 0}
					<div class="flex justify-between gap-4">
						<dt class="text-text-muted">Tags</dt>
						<dd class="text-text truncate font-mono text-xs">
							{tmpl.tags.join(" · ")}
						</dd>
					</div>
				{/if}
				{#if tmpl.cpuLimit}
					<div class="flex justify-between gap-4">
						<dt class="text-text-muted">CPU limit</dt>
						<dd class="text-text">{tmpl.cpuLimit}</dd>
					</div>
				{/if}
				{#if tmpl.memoryLimitMb}
					<div class="flex justify-between gap-4">
						<dt class="text-text-muted">Memory limit</dt>
						<dd class="text-text">
							{tmpl.memoryLimitMb} MB
						</dd>
					</div>
				{/if}
			</dl>
		</div>

		{#if Object.keys(tmpl.envVars ?? {}).length > 0}
			<div class="rounded-md panel p-5">
				<h2
					class="mb-3 text-xs font-semibold tracking-widest text-text-subtle uppercase"
				>
					Env vars
				</h2>
				<dl class="space-y-2 text-sm">
					{#each Object.entries(tmpl.envVars ?? {}) as [key, value] (key)}
						<div class="flex justify-between gap-4">
							<dt class="text-text-muted">{key}</dt>
							<dd class="truncate text-text">
								{value}
							</dd>
						</div>
					{/each}
				</dl>
			</div>
		{/if}
	</div>

	{#if runtime.length > 0}
		<div class="rounded-md panel p-5">
			<h2
				class="mb-3 text-xs font-semibold tracking-widest text-text-subtle uppercase"
			>
				Runtime
			</h2>
			<ul class="space-y-2 font-mono text-xs text-text">
				{#each runtime as line (line)}
					<li class="truncate">{line}</li>
				{/each}
			</ul>
		</div>
	{/if}

	{#if data.links.length > 0}
		<div class="rounded-md panel p-5">
			<h2
				class="mb-3 text-xs font-semibold tracking-widest text-text-subtle uppercase"
			>
				Deploys alongside
			</h2>
			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				{#each data.links as link (link.alias)}
					<div
						class="flex items-center gap-3 rounded-md border border-border p-3"
					>
						<TemplateIcon category={null} class="size-8" icon={link.icon} />
						<div class="min-w-0">
							<p class="truncate text-sm font-medium text-text">
								{link.name}
							</p>
							<p class="truncate text-xs text-text-subtle">
								{link.image}:{link.tag} · alias {link.alias}
							</p>
						</div>
					</div>
				{/each}
			</div>
		</div>
	{/if}

	{#if tmpl.sourceUrl}
		{#await getTemplateRepo(tmpl.id) then repo}
			{#if repo}
				<div class="rounded-md panel p-5">
					<h2 class="eyebrow mb-3">Repository</h2>
					<div class="flex flex-wrap gap-6 text-sm">
						{#if repo.stars !== null}
							<div class="flex items-center gap-1.5 text-text-muted">
								<Star class="size-3.5" />
								{repo.stars.toLocaleString()} stars
							</div>
						{/if}
						{#if repo.pushedAt}
							<div class="flex items-center gap-1.5 text-text-muted">
								<GitCommitHorizontal class="size-3.5" />
								Pushed {timeAgo(repo.pushedAt)}
							</div>
						{/if}
						{#if repo.latestReleaseTag}
							<div class="flex items-center gap-1.5 text-text-muted">
								<Tag class="size-3.5" />
								{repo.latestReleaseTag}
								{#if repo.latestReleasePublishedAt}
									· {timeAgo(repo.latestReleasePublishedAt)}
								{/if}
							</div>
						{/if}
					</div>
				</div>

				{#if repo.readmeHtml}
					<div class="rounded-md panel p-6">
						<h2 class="eyebrow mb-3">Readme</h2>
						<div class="readme max-w-none text-sm text-text">
							{@html repo.readmeHtml}
						</div>
					</div>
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
