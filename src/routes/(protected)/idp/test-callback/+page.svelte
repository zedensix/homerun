<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();
	const result = $derived(data.result);
	const passed = $derived(
		result.steps.length > 0 && result.steps.every((step) => step.ok),
	);

	onMount(() => title.set("Test sign-in"));
</script>

{#snippet claims(name: string, value: object)}
	<PageSection title={name}>
		<pre
			class="border-border bg-side overflow-x-auto rounded-xl border p-4 font-mono text-xs">{JSON.stringify(
				value,
				null,
				2,
			)}</pre>
	</PageSection>
{/snippet}

<div class="page">
	<PageHeader
		description={passed
			? "Everything worked: this is what the app receives when you sign in."
			: "It stopped at the step marked below."}
		title="Test sign-in{result.appName ? ` for ${result.appName}` : ''}"
	>
		{#snippet actions()}
			{#if result.appId}
				<Button
					href={resolve("/(protected)/idp/[appId]", { appId: result.appId })}
					variant="outline">Back to the app</Button
				>
			{/if}
		{/snippet}
	</PageHeader>

	<ol class="border-border divide-border divide-y border-y">
		{#each result.steps as step (step.label)}
			<li class="flex flex-col gap-0.5 py-3.5">
				<State
					class={step.ok ? "text-text!" : ""}
					label={step.label}
					tone={step.ok ? "ok" : "bad"}
				/>
				<p class="text-text-subtle pl-5.5 text-xs wrap-anywhere">
					{step.detail}
				</p>
			</li>
		{/each}
	</ol>

	{#if result.idTokenClaims}
		{@render claims("ID token", result.idTokenClaims)}
	{/if}
	{#if result.userinfo}{@render claims("Userinfo", result.userinfo)}{/if}
</div>
