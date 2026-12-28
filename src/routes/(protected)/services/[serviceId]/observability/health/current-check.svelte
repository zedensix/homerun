<script lang="ts">
	import CommandStrip from "#lib/components/command-strip.svelte";
	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import type { StateLook } from "#lib/ui/state.js";

	interface Props {
		applied: {
			interval: number | null;
			log: {
				at: string | null;
				exitCode: number | null;
				output: string | null;
			}[];
			retries: number | null;
			startPeriod: number | null;
			status: string | null;
			test: string | null;
			timeout: number | null;
		} | null;
		/** Where the check comes from, in one sentence. */
		source: string;
	}

	const { applied, source }: Props = $props();

	const LOOKS: Record<string, StateLook> = {
		healthy: { label: "Healthy", tone: "ok" },
		starting: { label: "Starting", tone: "busy" },
		unhealthy: { label: "Unhealthy", tone: "bad" },
	};

	const look = $derived(applied?.status ? LOOKS[applied.status] : undefined);
	const value = (amount: number | null, unit = "") =>
		amount === null ? "Docker's default" : `${amount}${unit}`;
</script>

{#snippet check()}
	<PageSection description={source} title="Current healthcheck">
		{#snippet action()}
			{#if look}<State {...look} />{/if}
		{/snippet}
		{#if applied?.test}
			<CommandStrip label="Command" value={applied.test} />
		{/if}
		{#if applied && applied.log.length > 0}
			<TableFrame label="Last checks, newest first" minWidth="28rem">
				<thead>
					<tr>
						<th class="w-[20%]" scope="col">Checked at</th>
						<th class="w-[20%]" scope="col">Result</th>
						<th scope="col">Output</th>
					</tr>
				</thead>
				<tbody>
					{#each applied.log.toReversed() as entry, i (i)}
						<tr>
							<td class="whitespace-nowrap"
								>{entry.at ? new Date(entry.at).toLocaleTimeString() : ""}</td
							>
							<td>
								<State
									label={entry.exitCode === 0
										? "Passed"
										: `Exit ${entry.exitCode ?? "?"}`}
									tone={entry.exitCode === 0 ? "ok" : "bad"}
								/>
							</td>
							<td class="font-mono text-xs wrap-anywhere"
								>{entry.output ?? ""}</td
							>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
		{/if}
	</PageSection>
{/snippet}

{#if applied?.test}
	<DetailColumns
		facts={[
			{ label: "Every", value: value(applied.interval, " s") },
			{ label: "Gives up after", value: value(applied.timeout, " s") },
			{ label: "Unhealthy after", value: `${value(applied.retries)} failures` },
			{ label: "Grace at start", value: value(applied.startPeriod, " s") },
		]}
		title="Timing"
	>
		{@render check()}
	</DetailColumns>
{:else}
	{@render check()}
{/if}
