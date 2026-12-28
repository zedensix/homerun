<script lang="ts">
	import CopyButton from "#lib/components/copy/button.svelte";

	interface Props {
		values: { hint?: string; label: string; value: string }[];
	}

	const { values }: Props = $props();
</script>

<dl class="border-border divide-border divide-y border-y">
	{#each values as { hint, label, value } (label)}
		<div class="flex items-center gap-4 py-2">
			<div
				class="flex min-w-0 flex-1 flex-col gap-x-6 gap-y-0.5 md:flex-row md:items-baseline"
			>
				<dt class="text-text-subtle shrink-0 md:w-48">{label}</dt>
				<dd class="flex min-w-0 flex-col gap-0.5">
					<code class="text-text font-mono text-[0.8125rem] wrap-anywhere"
						>{value}</code
					>
					{#if hint}<span class="text-text-subtle text-xs">{hint}</span>{/if}
				</dd>
			</div>
			<CopyButton {label} {value} />
		</div>
	{/each}
</dl>
