<script lang="ts">
	import CopyButton from "#lib/components/copy/button.svelte";

	const { code, title }: { code: string; title: string } = $props();
</script>

<div class="border-border bg-side flex min-w-0 flex-col rounded-xl border">
	<div
		class="border-border flex items-center justify-between border-b py-1.5 pr-1.5 pl-4"
	>
		<h3 class="text-text text-[0.8125rem] font-bold">{title}</h3>
		<CopyButton
			class="size-9 justify-center"
			label={title.toLowerCase()}
			value={code}
		/>
	</div>
	<pre
		class="text-text max-h-128 overflow-y-auto px-4 py-3.5 font-mono text-[0.8125rem] leading-5 wrap-anywhere whitespace-pre-wrap">{code}</pre>
</div>
