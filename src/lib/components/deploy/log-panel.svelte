<script lang="ts">
	import AnsiLine from "#lib/components/ansi-line.svelte";
	import CopyButton from "#lib/components/copy/button.svelte";
	import { stripAnsi } from "#lib/ui/ansi.js";

	const {
		errorMessage,
		fill = false,
		log,
		logName = "build log",
	}: {
		errorMessage: string | null;
		/** Grows to the height its parent leaves instead of capping at 16rem. */
		fill?: boolean;
		log: string;
		/** What the log is, for the copy button: "build log", "backup log". */
		logName?: string;
	} = $props();

	const lines = $derived(log.split("\n").filter(Boolean));
	const copyValue = $derived(
		stripAnsi(errorMessage ? `${errorMessage}\n\n${log}` : log),
	);
</script>

<div class="relative {fill ? 'flex min-h-0 flex-1 flex-col' : ''}">
	<CopyButton
		class="bg-side absolute top-1.5 right-1.5"
		label={errorMessage ? `the error and ${logName}` : `the ${logName}`}
		text="Copy"
		value={copyValue}
	/>
	<div class="overflow-y-auto log-output {fill ? 'flex-1' : 'max-h-96'}">
		{#each lines as line, i (i)}
			<AnsiLine {line} />
		{/each}
	</div>
</div>
