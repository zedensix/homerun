<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { Button } from "@zedensix/ui/button";
	import { tick } from "svelte";

	import AnsiLine from "#lib/components/ansi-line.svelte";
	import DeployStepper from "#lib/components/deploy/stepper.svelte";
	import RunStatusBadge from "#lib/components/run-status-badge.svelte";
	import { isPhaseLine, TRIAL_PHASES } from "#lib/deploy/phases.js";
	import {
		trialAttempts,
		type UpdateTrialStatus,
	} from "#lib/image/versions.js";
	import type { Service } from "#lib/server/db/schema.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		check: NonNullable<Service["updateCheck"]>;
		tag: string;
	}

	const { check, tag }: Props = $props();

	const TRIAL_POLL_MS = 2000;

	const TRIAL_STATUS: Record<UpdateTrialStatus, string> = {
		failed: "failed",
		passed: "running",
		running: "starting",
	};

	let retrying = $state(false);
	let trialLogEl = $state<HTMLElement | undefined>();

	const trial = $derived(check.trial ?? null);

	$effect(() => {
		if (trial?.status !== "running") {
			return;
		}
		const timer = setInterval(() => refreshAll(), TRIAL_POLL_MS);
		return () => clearInterval(timer);
	});

	$effect(() => {
		const lineCount = trial?.log?.length ?? 0;
		if (lineCount > 0 && trialLogEl) {
			void tick().then(() => {
				trialLogEl?.scrollTo({ top: trialLogEl.scrollHeight });
			});
		}
	});
</script>

{#if check.available}
	<div class="border-border flex flex-col gap-4 rounded-xl border p-5">
		<div class="flex flex-wrap items-center gap-3">
			<p class="text-text min-w-0 grow font-semibold">
				{check.available.tag === tag
					? `A newer :${check.available.tag} image is out`
					: `:${check.available.tag} is out`}
			</p>
			{#if trial && trial.status !== "running"}
				<form
					action="?/retryTrial"
					method="POST"
					{@attach enhanced(
						enhanceToast({
							loading: "Starting the trial again",
							onComplete: () => refreshAll(),
							onSettled: () => {
								retrying = false;
							},
							onStart: () => {
								retrying = true;
							},
							success: (data) => `Trying :${String(data?.tag ?? "")} again.`,
						}),
					)}
				>
					<Button loading={retrying} type="submit" variant="outline">
						{trial.status === "failed" ? "Retry trial" : "Run the trial again"}
					</Button>
				</form>
			{/if}
			{#if trial?.status !== "failed"}
				<form
					action="?/applyUpdate"
					method="POST"
					{@attach enhanced(
						enhanceToast({
							loading: "Queuing the update",
							success: (data) => `Deploying :${String(data?.tag ?? "")}.`,
						}),
					)}
				>
					<Button disabled={trial?.status === "running"} type="submit">
						Update now
					</Button>
				</form>
			{/if}
		</div>
		{#if trial?.status === "failed"}
			<p class="text-bad">
				The trial run of :{trial.tag} never got healthy ({trialAttempts(
					trial.attempts,
				)}), so it isn't offered. Fix what's below and retry the trial.
			</p>
		{/if}
		{#if trial}
			{#if trial.log}
				<div class="border-border rounded-xl border">
					<DeployStepper
						buildSource="image"
						log={trial.log.join("\n")}
						noun="Trial run of :{trial.tag}"
						phases={TRIAL_PHASES}
						status={TRIAL_STATUS[trial.status]}
						successLabel="Trial run of :{trial.tag} passed"
					/>
					<div
						class="log-output h-48 overflow-y-auto rounded-b-xl"
						bind:this={trialLogEl}
					>
						{#each trial.log.filter((line) => !isPhaseLine(line)) as line, i (i)}
							<AnsiLine {line} />
						{/each}
					</div>
				</div>
			{:else}
				<div class="space-y-2">
					<div class="flex items-center gap-2 text-xs">
						<span class="text-text-muted">Trial run of :{trial.tag}</span>
						<RunStatusBadge
							error={trial.message}
							success={trial.status === "running"
								? null
								: trial.status === "passed"}
						/>
						{#if trial.status === "passed" && trial.message}
							<span class="text-text-muted">{trial.message}</span>
						{/if}
					</div>
					{#if trial.status === "failed" && trial.message}
						<pre
							class="bg-surface-2 max-h-48 overflow-auto rounded-md p-3 font-mono text-xs whitespace-pre-wrap">{trial.message}</pre>
					{/if}
				</div>
			{/if}
		{/if}
	</div>
{/if}
