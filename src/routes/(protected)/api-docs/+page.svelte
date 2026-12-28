<script lang="ts">
	import { resolve } from "$app/paths";
	import { Download, KeyRound } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import ApiCodePanel from "#lib/components/api-docs/code-panel.svelte";
	import EndpointNav from "#lib/components/api-docs/endpoint-nav.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set("API docs"));

	const endpoint = $derived(data.endpoint);
</script>

<div class="page">
	<PageHeader
		description="Everything the dashboard does, over HTTP."
		title="API docs"
	>
		{#snippet actions()}
			<Button
				download="openapi.json"
				href={resolve("api/v1/openapi.json")}
				variant="outline"
			>
				<Download class="size-4" />
				OpenAPI file
			</Button>
			<Button href={resolve("/(protected)/profile/api-keys/new")}>
				<KeyRound class="size-4" />
				New API key
			</Button>
		{/snippet}
	</PageHeader>

	<div class="flex flex-wrap gap-x-14 gap-y-8">
		<EndpointNav active={endpoint?.id ?? ""} groups={data.groups} />

		{#if endpoint}
			<section class="flex min-w-0 flex-[999_1_27.5rem] flex-col gap-7">
				<div class="flex flex-col gap-1.5">
					<h2 class="text-text text-xl leading-7 font-bold tracking-[-0.01em]">
						{endpoint.title}
					</h2>
					<p class="flex items-baseline gap-2 font-mono">
						<span
							class="text-xs {endpoint.method === 'DELETE'
								? 'text-bad'
								: 'text-text-subtle'}">{endpoint.method}</span
						>
						<code class="text-text text-[0.8125rem] wrap-anywhere"
							>{endpoint.servedPath}</code
						>
					</p>
					{#if endpoint.description}
						<p class="text-text-muted">{endpoint.description}</p>
					{/if}
				</div>

				{#if endpoint.parameters.length > 0}
					<TableFrame label="Parameters" minWidth="18.75rem">
						<thead>
							<tr>
								<th class="w-[24%]" scope="col">Parameter</th>
								<th class="w-[76%]" scope="col">What it does</th>
							</tr>
						</thead>
						<tbody>
							{#each endpoint.parameters as parameter (parameter.name)}
								<tr data-row>
									<th scope="row">
										<span
											class="text-text font-mono text-[0.8125rem] wrap-anywhere"
											>{parameter.name}</span
										>
									</th>
									<td>
										{parameter.description}{#if parameter.required}<span
												class="text-text-subtle ml-1.5">Required</span
											>{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</TableFrame>
				{/if}

				<ApiCodePanel code={endpoint.request} title="Request" />
				{#if endpoint.response}
					<ApiCodePanel code={endpoint.response} title="Response" />
				{/if}
			</section>
		{/if}
	</div>
</div>
