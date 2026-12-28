<script lang="ts">
	import { ChevronRight } from "@lucide/svelte";
	import { Textarea } from "@zedensix/ui/textarea";

	import Field from "#lib/components/delivery/field.svelte";

	/** What an empty field means, when a certificate may already be saved. */
	const { placeholder }: { placeholder?: string } = $props();

	const FIELDS = [
		{ label: "CA certificate", name: "tlsCa" },
		{ label: "Client certificate", name: "tlsCert" },
		{ label: "Client key", name: "tlsKey" },
	];
</script>

<details class="border-border group border-y">
	<summary
		class="flex min-h-14 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden"
	>
		<span class="text-text flex-1 font-semibold">TLS client certificate</span>
		<span class="text-text-muted">Only for tcp://</span>
		<ChevronRight
			class="text-text-subtle size-4 transition-transform group-open:rotate-90"
		/>
	</summary>
	<div class="grid gap-6 pb-5 lg:grid-cols-3">
		{#each FIELDS as field (field.name)}
			<Field for={field.name} label={field.label}>
				<Textarea
					id={field.name}
					class="resize-none font-mono text-[0.8125rem]"
					name={field.name}
					{placeholder}
					rows={4}
				/>
			</Field>
		{/each}
	</div>
</details>
