<script lang="ts" module>
	export interface Fact {
		href?: string;
		label: string;
		/** Set in the monospaced face: a command, an address, an id. */
		mono?: boolean;
		value: string | null | undefined;
	}
</script>

<script lang="ts">
	const { facts }: { facts: Fact[] } = $props();

	const known = $derived(facts.filter((fact) => fact.value));
</script>

<dl class="flex flex-col">
	{#each known as fact (fact.label)}
		<div
			class="border-border flex min-h-11 items-center justify-between gap-6 border-b py-2"
		>
			<dt class="text-text-muted shrink-0">{fact.label}</dt>
			<dd
				class="text-text min-w-0 text-right wrap-anywhere {fact.mono
					? 'font-mono text-xs'
					: 'font-semibold'}"
			>
				{#if fact.href}
					<a class="text-accent hover:underline" href={fact.href}
						>{fact.value}</a
					>
				{:else}
					{fact.value}
				{/if}
			</dd>
		</div>
	{/each}
</dl>
