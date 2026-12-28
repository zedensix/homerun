<script lang="ts">
	import { resolve } from "$app/paths";
	import { Globe } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as Select from "@zedensix/ui/select";

	import EmptyState from "#lib/components/empty-state.svelte";
	import { labelClass } from "#lib/components/form-styles.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let dnsDomainId = $state("");
	$effect(() => {
		dnsDomainId ||= data.available[0]?.id ?? "";
	});
	let submitting = $state(false);

	const picked = $derived(
		data.available.find((domain) => domain.id === dnsDomainId),
	);
</script>

<div class="page">
	<PageHeader
		description="Pick one of your domains to get addresses on it."
		title="Add a mail domain"
	/>
	{#if data.available.length === 0}
		<EmptyState
			icon={Globe}
			subtitle="Add the domain under DNS first, then come back."
			title="No domain left to add"
		>
			<Button href={resolve("dns")} variant="outline">Go to DNS</Button>
		</EmptyState>
	{:else}
		<form
			action="?/create"
			class="section-card flex flex-col gap-6"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't add the domain.",
					loading: "Adding the domain and generating its DKIM key",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: "Domain added. Publish its DNS records next.",
				}),
			)}
		>
			{#if form?.error}
				<p class="text-bad">{form.error}</p>
			{/if}
			<div class="sm:w-1/2">
				<label class={labelClass} for="mailDnsDomain">Domain</label>
				<Select.Root name="dnsDomainId" type="single" bind:value={dnsDomainId}>
					<Select.Trigger class="w-full" id="mailDnsDomain">
						{picked?.name ?? "Pick a domain"}
					</Select.Trigger>
					<Select.Content>
						{#each data.available as domain (domain.id)}
							<Select.Item label={domain.name} value={domain.id} />
						{/each}
					</Select.Content>
				</Select.Root>
				{#if picked}
					<p class="text-text-subtle mt-1.5 text-xs">
						{picked.linked
							? "Homerun can add its mail records for you."
							: "It isn't linked to a DNS provider, so you add its mail records by hand."}
					</p>
				{/if}
			</div>
			<div class="flex gap-2">
				<Button disabled={submitting || !dnsDomainId} type="submit"
					>Add domain</Button
				>
				<Button href={resolve("mail")} variant="ghost">Cancel</Button>
			</div>
		</form>
	{/if}
</div>
