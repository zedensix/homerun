<script lang="ts">
	interface Choice {
		hint?: string;
		label: string;
		value: string;
	}

	interface Props {
		label: string;
		name: string;
		onchange?: (value: string) => void;
		options: Choice[];
		value: string;
	}

	let { label, name, onchange, options, value = $bindable() }: Props = $props();
</script>

<input {name} type="hidden" {value} />
<div
	class="border-border divide-border divide-y border-y"
	aria-label={label}
	role="radiogroup"
>
	{#each options as option (option.value)}
		{const picked = $derived(value === option.value)}
		<button
			class="flex w-full items-start gap-3 py-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			aria-checked={picked}
			onclick={() => {
				value = option.value;
				onchange?.(option.value);
			}}
			role="radio"
			type="button"
		>
			<span
				class="mt-0.5 size-4 shrink-0 rounded-full {picked
					? 'border-accent border-5'
					: 'border-input border'}"
			></span>
			<span class="flex min-w-0 flex-col gap-0.5">
				<span class="text-text font-semibold">{option.label}</span>
				{#if option.hint}
					<span class="text-text-subtle text-xs">{option.hint}</span>
				{/if}
			</span>
		</button>
	{/each}
</div>
