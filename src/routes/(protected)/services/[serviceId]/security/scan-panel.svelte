<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";

	import Alert from "#lib/components/alert.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import {
		BLOCK_SEVERITY_OPTIONS,
		evaluateScanPolicy,
		type ImageScanStatus,
		SCAN_SEVERITIES,
		type ScanBlockPolicy,
		type ScanSeverity,
		type SeverityCounts,
	} from "#lib/image/scan.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import { SEVERITY_CLASS } from "./severity-class";

	interface Scan {
		counts: SeverityCounts;
		error: string | null;
		fixableCounts: SeverityCounts | null;
		imageRef: string;
		scannedAt: Date;
		status: ImageScanStatus;
	}

	interface Props {
		blockPolicy: ScanBlockPolicy;
		canChangeScanPolicy: boolean;
		deployed: boolean;
		latest: Scan | null;
		latestOk: Scan | undefined;
		scanning: boolean;
	}

	const {
		blockPolicy,
		canChangeScanPolicy,
		deployed,
		latest,
		latestOk,
		scanning,
	}: Props = $props();

	let submitting = $state(false);

	const policyLabel = $derived(
		`${
			BLOCK_SEVERITY_OPTIONS.find(
				(option) => option.value === (blockPolicy.severity ?? "off"),
			)?.label ?? "Off"
		}${blockPolicy.severity && blockPolicy.fixableOnly ? ", fixable only" : ""}`,
	);
	const verdict = $derived(
		latestOk ? evaluateScanPolicy(latestOk, blockPolicy) : null,
	);

	const LOOK = {
		failed: { label: "Scan failed", tone: "bad" },
		ok: { label: "Scanned", tone: "ok" },
		skipped: { label: "Skipped", tone: "off" },
	} as const;

	function countFor(counts: SeverityCounts, severity: ScanSeverity): number {
		return counts[severity.toLowerCase() as keyof SeverityCounts];
	}
</script>

{#snippet description()}
	Every deploy scans the image with Trivy before it starts. {#if blockPolicy.severity}Blocked
		at {policyLabel}{:else}Nothing is blocked{/if}{#if canChangeScanPolicy},
		<a class="text-accent hover:underline" href={resolve("settings/docker")}
			>change the policy</a
		>{/if}.
{/snippet}

{#snippet scanNow()}
	<form
		action="?/scan"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't queue the scan.",
				loading: "Queueing a scan",
				onComplete: () => refreshAll(),
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Scan queued.",
			}),
		)}
	>
		<Button
			disabled={submitting || scanning || !deployed}
			type="submit"
			variant="outline"
		>
			{#if scanning}
				<Spinner />
				Scanning
			{:else}
				Scan now
			{/if}
		</Button>
	</form>
{/snippet}

<PageSection action={scanNow} {description} title="Image scan">
	{#if latest}
		<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
			<State {...LOOK[latest.status]} />
			<span class="text-text wrap-anywhere">{latest.imageRef}</span>
			<span class="text-text-subtle">{timeAgo(latest.scannedAt)}</span>
		</div>
		{#if latest.error}
			<p class="text-text-muted">{latest.error}</p>
		{/if}
		{#if verdict?.blocked && blockPolicy.severity}
			<Alert title="The latest scan fails the block policy." variant="error">
				A deploy of this image would fail. {verdict.reason}
			</Alert>
		{/if}
		{#if latestOk}
			<dl
				class="border-border grid grid-cols-3 gap-x-6 gap-y-5 border-y py-5 sm:grid-cols-5"
			>
				{#each SCAN_SEVERITIES as severity (severity)}
					{const count = $derived(countFor(latestOk.counts, severity))}
					<div class="flex flex-col-reverse gap-0.5">
						<dt class="text-text-subtle text-xs capitalize">
							{severity.toLowerCase()}
						</dt>
						<dd
							class="text-2xl font-bold tabular-nums {count > 0
								? SEVERITY_CLASS[severity]
								: 'text-text-subtle'}"
						>
							{count}
						</dd>
					</div>
				{/each}
			</dl>
		{/if}
	{:else}
		<p class="text-text-muted">
			{deployed
				? "No scans yet. The next deploy scans the image, or scan it now."
				: "No scans yet. The first deploy scans the image."}
		</p>
	{/if}
</PageSection>
