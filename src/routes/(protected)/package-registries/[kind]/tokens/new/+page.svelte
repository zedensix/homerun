<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import CodeBlock from "#lib/components/code/block.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import RegistryTokenForm from "#lib/components/registry/token-form.svelte";

	const { data, form } = $props();

	const tokensHref = $derived(
		resolve("/(protected)/package-registries/[kind]/tokens", {
			kind: data.kind,
		}),
	);
</script>

{#if form?.success && "created" in form && form.created}
	<PageSection
		description="This is the only time the secret is shown, so copy what you need now."
		title="{form.created.username} is ready"
	>
		<div class="grid gap-6 xl:grid-cols-2">
			{#each form.snippets as snippet (snippet.title)}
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
		<div>
			<Button href={tokensHref} variant="outline">Back to tokens</Button>
		</div>
	</PageSection>
{:else}
	<RegistryTokenForm
		backHref={tokensHref}
		description="It can install and publish. The secret is made for you and shown once."
	/>
{/if}
