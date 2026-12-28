<script lang="ts">
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import type { ImageScanStatus, SeverityCounts } from "#lib/image/scan.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	interface Props {
		scans: {
			counts: SeverityCounts;
			error: string | null;
			id: string;
			imageRef: string;
			scannedAt: Date;
			source: string;
			status: ImageScanStatus;
		}[];
	}

	const { scans }: Props = $props();
</script>

<PageSection title="Scan history">
	<TableFrame label="Scan history" minWidth="44rem">
		<thead>
			<tr>
				<th class="w-[44%]" scope="col">Image</th>
				<th class="w-[26%]" scope="col">Result</th>
				<th class="w-[15%]" scope="col">Pulled from</th>
				<th class="w-[15%]" scope="col">Scanned</th>
			</tr>
		</thead>
		<tbody>
			{#each scans as scan (scan.id)}
				<tr data-row>
					<th class="wrap-anywhere" scope="row">{scan.imageRef}</th>
					<td>
						{#if scan.status === "ok"}
							{scan.counts.critical} critical, {scan.counts.high} high,
							{scan.counts.medium} medium
						{:else if scan.status === "failed"}
							<State
								label="Failed"
								title={scan.error ?? undefined}
								tone="bad"
							/>
						{:else}
							<State
								label="Skipped"
								title={scan.error ?? undefined}
								tone="off"
							/>
						{/if}
					</td>
					<td class="capitalize">{scan.source}</td>
					<td class="whitespace-nowrap">
						<time
							datetime={new Date(scan.scannedAt).toISOString()}
							title={scan.scannedAt.toLocaleString()}
							>{timeAgo(scan.scannedAt)}</time
						>
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
</PageSection>
