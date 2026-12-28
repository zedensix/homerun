<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import MailAliasFields from "#lib/components/mail/alias-fields.svelte";
	import MailDomainSelect from "#lib/components/mail/domain-select.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let domainId = $state("");
	$effect(() => {
		domainId ||= data.domains[0]?.id ?? "";
	});
	let submitting = $state(false);

	const domainName = $derived(
		data.domains.find((domain) => domain.id === domainId)?.name ?? "",
	);
</script>

<div class="page">
	<PageHeader
		description="Mail sent to it is forwarded somewhere else."
		title="New alias"
	/>
	<form
		action="?/create"
		class="section-card flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't add the alias.",
				loading: "Adding the alias",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Alias added.",
			}),
		)}
	>
		{#if form?.error}
			<p class="text-bad">{form.error}</p>
		{/if}
		<div class="grid gap-6 sm:grid-cols-2">
			<div>
				<label class={labelClass} for="mailAliasLocalPart">Address</label>
				<div class="flex items-center gap-2">
					<input
						id="mailAliasLocalPart"
						class={inputClass}
						autocomplete="off"
						name="localPart"
						placeholder="hello"
					/>
					<span class="text-text-muted shrink-0">@{domainName}</span>
				</div>
				<p class="text-text-subtle mt-1.5 text-xs">
					Leave empty to catch everything that has no mailbox or alias.
				</p>
			</div>
			<MailDomainSelect domains={data.domains} bind:value={domainId} />
		</div>
		<MailAliasFields values={{ destinations: [], enabled: true }} />
		<div class="flex gap-2">
			<Button disabled={submitting} type="submit">Add alias</Button>
			<Button href={resolve("mail/aliases")} variant="ghost">Cancel</Button>
		</div>
	</form>
</div>
