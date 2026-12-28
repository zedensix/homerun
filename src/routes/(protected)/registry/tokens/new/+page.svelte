<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import CommandStrip from "#lib/components/command-strip.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import RegistryTokenForm from "#lib/components/registry/token-form.svelte";
	import { title } from "#lib/store/title.js";

	const { data, form } = $props();

	onMount(() => title.set("New registry token"));

	const tokensHref = resolve("registry/tokens");
	const host = $derived(data.status.publicHost ?? data.status.internalEndpoint);
</script>

{#if form?.created}
	<PageSection
		description="This is the only time the secret is shown, so copy it now."
		title="{form.created.username} is ready"
	>
		<CommandStrip
			label="Sign in"
			value={`docker login ${host} -u ${form.created.username} -p ${form.created.secret}`}
		/>
		<div>
			<Button href={tokensHref} variant="outline">Back to tokens</Button>
		</div>
	</PageSection>
{:else}
	<RegistryTokenForm
		backHref={tokensHref}
		description="It can push and pull. The secret is made for you and shown once."
	/>
{/if}
