<script lang="ts">
	import CopyButton from "#lib/components/copy/button.svelte";

	const { label, value }: { label: string; value: string } = $props();
</script>

<div
	class="border-border bg-side flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border py-2.5 pr-2.5 pl-5"
>
	<span class="font-semibold">{label}</span>
	<code
		class="text-text-muted min-w-0 flex-1 basis-60 font-mono text-[0.8125rem] wrap-anywhere"
		>{value}</code
	>
	<CopyButton class="size-9 justify-center" {label} {value} />
</div>
