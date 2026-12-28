<script lang="ts">
	import CommandStrip from "#lib/components/command-strip.svelte";
	import CopyButton from "#lib/components/copy/button.svelte";
	import Segmented from "#lib/components/segmented.svelte";
	import { sdkSnippets } from "#lib/error-tracking/snippets.js";

	interface Props {
		/** Whether deploys set the Sentry variables, so server snippets need no DSN. */
		injected: boolean;
		publicDsn: string;
		serverDsn: string;
	}

	const { injected, publicDsn, serverDsn }: Props = $props();

	const snippets = $derived(sdkSnippets(publicDsn, serverDsn, injected));
	let picked = $state("node");
	const snippet = $derived(
		snippets.find((candidate) => candidate.id === picked) ?? snippets[0],
	);
</script>

<Segmented
	active={snippet.id}
	label="Language"
	onSelect={(id) => (picked = id)}
	segments={snippets.map(({ id, label }) => ({ id, label }))}
/>
<div class="flex flex-col gap-3">
	<CommandStrip label="Install" value={snippet.install} />
	<div class="border-border bg-side relative rounded-xl border">
		<pre
			class="text-text overflow-x-auto px-5 py-4 pr-12 font-mono text-[0.8125rem] leading-5">{snippet.code}</pre>
		<CopyButton
			class="absolute top-2.5 right-2.5"
			label="snippet"
			value={snippet.code}
		/>
	</div>
</div>
