<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { ExternalLink } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { untrack } from "svelte";

	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import type { DnsConnectionSummary } from "#lib/dto/dns/connection-dto.js";
	import type { DnsProviderField } from "#lib/services/dns-providers/types.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		/** The connection to edit, null to add one. */
		connection: DnsConnectionSummary | null;
		providers: {
			docsUrl: string;
			fields: DnsProviderField[];
			id: string;
			name: string;
		}[];
	}

	const { connection, providers }: Props = $props();

	let providerId = $state("");
	let name = $state(untrack(() => connection?.name ?? ""));

	const provider = $derived(
		providers.find(
			(candidate) => candidate.id === (connection?.provider ?? providerId),
		) ?? null,
	);
</script>

<form
	action="{resolve('dns/providers')}?/saveConnection"
	class="section-card flex flex-col gap-6"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't connect the provider.",
			loading: "Saving and testing the connection",
			onSuccess: () => {
				void goto(resolve("dns/providers"), { refreshAll: true });
			},
			success: (result) =>
				result && "saved" in result && typeof result.saved === "string"
					? result.saved
					: "Connected.",
		}),
	)}
>
	<input name="connectionId" type="hidden" value={connection?.id ?? ""} />
	{#if !connection}
		<div class="sm:w-1/2">
			<p class={labelClass}>Provider</p>
			<SelectRoot name="provider" type="single" bind:value={providerId}>
				<SelectTrigger class="w-full" aria-label="Provider"
					>{provider?.name ?? "Pick a provider"}</SelectTrigger
				>
				<SelectContent>
					{#each providers as option (option.id)}
						<SelectItem label={option.name} value={option.id} />
					{/each}
				</SelectContent>
			</SelectRoot>
		</div>
	{/if}
	{#if provider}
		<p class="text-text-muted flex flex-wrap items-center gap-1">
			{connection
				? `Leave a secret empty to keep it.`
				: `How to create ${provider.name} credentials:`}
			<a
				class="text-accent inline-flex items-center gap-0.5 hover:underline"
				href={provider.docsUrl}
				rel="noreferrer"
				target="_blank"
			>
				docs <ExternalLink class="size-3" />
			</a>
		</p>
		<div class="grid gap-6 sm:grid-cols-2">
			<div>
				<label class={labelClass} for="connection-name">Name</label>
				<input
					class={inputClass}
					id="connection-name"
					name="name"
					placeholder={provider.name}
					bind:value={name}
				/>
			</div>
			{#each provider.fields as field (field.key)}
				<div>
					<label class={labelClass} for="field-{field.key}">
						{field.label}{field.optional ? " (optional)" : ""}
					</label>
					{#if field.secret && field.key.toLowerCase().includes("json")}
						<textarea
							class="{inputClass} min-h-24 font-mono text-xs"
							id="field-{field.key}"
							name="field_{field.key}"
							placeholder={connection?.setFields.includes(field.key)
								? "Stored: leave blank to keep"
								: field.placeholder}></textarea>
					{:else}
						<input
							autocomplete="off"
							class={inputClass}
							id="field-{field.key}"
							name="field_{field.key}"
							placeholder={field.secret &&
							connection?.setFields.includes(field.key)
								? "Stored: leave blank to keep"
								: field.placeholder}
							type={field.secret ? "password" : "text"}
						/>
					{/if}
					{#if field.help}
						<p class="text-text-subtle mt-1.5 text-xs">{field.help}</p>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
	<div class="flex gap-2">
		<Button disabled={!provider} type="submit">Save and test</Button>
		<Button href={resolve("dns/providers")} variant="ghost">Cancel</Button>
	</div>
</form>
