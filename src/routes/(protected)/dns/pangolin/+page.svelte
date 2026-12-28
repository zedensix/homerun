<script lang="ts">
	import CheckBox from "#lib/components/check-box.svelte";
	import PangolinSection from "#lib/components/dns/pangolin-section.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let form = $state<HTMLFormElement | undefined>();
</script>

<div class="page">
	<PageHeader
		description="Reach your services when this server has no public address."
		title="Pangolin"
	/>

	<form
		action="?/setEnabled"
		class="border-border border-t"
		method="POST"
		bind:this={form}
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't change Pangolin.",
				loading: "Saving",
				success: (result) =>
					result && "enabled" in result && result.enabled
						? "Pangolin is on."
						: "Pangolin is off.",
			}),
		)}
	>
		<CheckBox
			checked={data.enabled}
			helperText="Sends traffic through a self-hosted Pangolin tunnel instead of straight to this server. Your DNS records keep being managed either way."
			id="pangolinEnabled"
			label="Use Pangolin"
			name="enabled"
			onCheckedChange={() => {
				void Promise.resolve().then(() => form?.requestSubmit());
			}}
		/>
	</form>

	{#if data.enabled}
		<PangolinSection settings={data.settings} />
		<PageSection
			description="A service's address has to be under one of these."
			title="Domains in Pangolin"
		>
			{#await data.domains}
				<Skeleton class="h-6 w-64" />
			{:then result}
				{#if result.error}
					<p class="text-text-muted">{result.error}</p>
				{:else if result.domains.length === 0}
					<p class="text-text-muted">No domains found.</p>
				{:else}
					<ul class="border-border divide-border divide-y border-y">
						{#each result.domains as domain (domain)}
							<li class="text-text py-3 font-semibold">{domain}</li>
						{/each}
					</ul>
				{/if}
			{/await}
		</PageSection>
	{/if}
</div>
