<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import MailDomainSelect from "#lib/components/mail/domain-select.svelte";
	import MailMailboxFields from "#lib/components/mail/mailbox-fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PasswordField from "#lib/components/password/field.svelte";
	import { MAIL_MAILBOX_KINDS } from "#lib/mail/index.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	let domainId = $state("");
	$effect(() => {
		domainId ||= data.domains[0]?.id ?? "";
	});
	let password = $state("");
	let submitting = $state(false);
	let kind = $state<"mailbox" | "noreply">("mailbox");

	const domainName = $derived(
		data.domains.find((domain) => domain.id === domainId)?.name ?? "",
	);
</script>

<div class="page">
	<PageHeader
		description="Sign in to it with the full address and its password."
		title="New address"
	/>
	<form
		action="?/create"
		class="section-card flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't add the mailbox.",
				loading: "Adding the mailbox",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Address added. The mail server picks it up in a moment.",
			}),
		)}
	>
		{#if form?.error}
			<p class="text-bad">{form.error}</p>
		{/if}
		<fieldset class="border-border divide-border divide-y border-y">
			<legend class="sr-only">Category</legend>
			{#each MAIL_MAILBOX_KINDS as option (option.value)}
				<label class="flex cursor-pointer items-start gap-3 py-4">
					<input
						class="accent-accent mt-0.5 size-4 shrink-0"
						name="kind"
						type="radio"
						value={option.value}
						bind:group={kind}
					/>
					<span class="flex min-w-0 flex-col gap-0.5">
						<span class="text-text font-semibold">{option.label}</span>
						<span class="text-text-subtle text-xs">{option.description}</span>
					</span>
				</label>
			{/each}
		</fieldset>
		<div class="grid gap-6 sm:grid-cols-2">
			<div>
				<label class={labelClass} for="mailLocalPart">Address</label>
				<div class="flex items-center gap-2">
					<input
						id="mailLocalPart"
						class={inputClass}
						autocomplete="off"
						name="localPart"
						placeholder={kind === "noreply" ? "noreply" : "jane"}
						required
					/>
					<span class="text-text-muted shrink-0">@{domainName}</span>
				</div>
			</div>
			<MailDomainSelect domains={data.domains} bind:value={domainId} />
		</div>
		<PasswordField
			autocomplete="new-password"
			id="mailPassword"
			label="Password"
			name="password"
			placeholder="At least 10 characters"
			required
			bind:value={password}
		/>
		<MailMailboxFields
			{kind}
			owners={data.owners}
			values={{
				displayName: null,
				enabled: true,
				ownerId: null,
				quotaMb: null,
			}}
		/>
		<div class="flex gap-2">
			<Button disabled={submitting} type="submit"
				>{kind === "noreply" ? "Add noreply address" : "Add mailbox"}</Button
			>
			<Button href={resolve("mail/mailboxes")} variant="ghost">Cancel</Button>
		</div>
	</form>
</div>
