<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import CodeBlock from "#lib/components/code/block.svelte";
	import CommandStrip from "#lib/components/command-strip.svelte";
	import ActionRow from "#lib/components/delivery/action-row.svelte";
	import Fact from "#lib/components/delivery/fact.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import { PACKAGE_REGISTRY_INFO } from "#lib/registry/package-registries.js";

	const { data } = $props();

	const info = $derived(PACKAGE_REGISTRY_INFO[data.kind]);
	const settingsHref = $derived(
		resolve("/(protected)/package-registries/[kind]/settings", {
			kind: data.kind,
		}),
	);
</script>

{#if data.status.enabled}
	<CommandStrip label="Registry address" value={data.status.usageUrl} />
{:else}
	<div class="border-border border-t">
		<ActionRow
			description="Homerun starts its container and keeps its packages in a volume of their own."
			title="The {info.label} registry is off"
		>
			<Button href={settingsHref} variant="outline">Turn it on</Button>
		</ActionRow>
	</div>
{/if}

<PageSection description={useIt} title="How to use it">
	<div class="grid gap-6 xl:grid-cols-2">
		{#each data.snippets as snippet (snippet.title)}
			<div class="flex min-w-0 flex-col gap-1.5">
				<h3 class="text-text font-semibold">{snippet.title}</h3>
				<CodeBlock
					class="bg-side!"
					code={snippet.code}
					html={snippet.html}
					label={snippet.title}
				/>
			</div>
		{/each}
	</div>
</PageSection>

{#snippet useIt()}
	Every request needs a token, installs included. A new token's page shows these
	with the token filled in.
	{#if !data.status.publicHost}
		Until you give it a public hostname, only services on the Homerun network
		reach it.
	{/if}
{/snippet}

<PageSection class="gap-2" description={info.description} title="Details">
	<dl>
		<Fact label="Status">
			{#if !data.status.enabled}
				<State label="Off" tone="off" />
			{:else if data.status.running}
				<State label="Running" tone="ok" />
			{:else}
				<State label="Not running" tone="bad" />
			{/if}
		</Fact>
		<Fact label="Public address">
			{data.status.publicHost
				? `https://${data.status.publicHost}/`
				: "Not published"}
		</Fact>
		<Fact label="Address on the Homerun network">
			<span class="font-mono text-[0.8125rem]">{data.status.internalUrl}</span>
		</Fact>
		<Fact label="Tokens">{data.status.tokenCount}</Fact>
	</dl>
</PageSection>
