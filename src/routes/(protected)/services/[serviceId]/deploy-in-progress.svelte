<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { tick } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import AnsiLine from "#lib/components/ansi-line.svelte";
	import DeployStepper from "#lib/components/deploy/stepper.svelte";
	import { useDeployProgress } from "#lib/deploy/progress.svelte.js";

	const { buildSource }: { buildSource: "git" | "image" } = $props();

	const progress = useDeployProgress();

	let log = $state<HTMLElement>();

	$effect(() => {
		if (progress.progressLines.length > 0 && log) {
			void tick().then(() => log?.scrollTo({ top: log.scrollHeight }));
		}
	});
</script>

{#if progress.pendingAction === "deploy"}
	<section class="flex flex-col gap-4" aria-label="Deploy in progress">
		<DeployStepper
			{buildSource}
			log={progress.progressLines.join("\n")}
			status={progress.progressStatus}
		/>
		<div class="log-output h-48 overflow-y-auto" bind:this={log}>
			{#if progress.progressLines.length === 0}
				<span class="text-text-muted">Waiting for the deploy to start…</span>
			{:else}
				{#each progress.progressLines as line, i (i)}
					<AnsiLine {line} />
				{/each}
			{/if}
		</div>
	</section>
{:else if progress.failedDeploymentId}
	{const failedId = $derived(progress.failedDeploymentId)}
	<Alert title="The last deploy failed">
		The version before it is untouched. Its log says what went wrong.
		{#snippet actions()}
			<Button href={progress.revisionHref(failedId)} variant="outline">
				See why
			</Button>
		{/snippet}
	</Alert>
{/if}
