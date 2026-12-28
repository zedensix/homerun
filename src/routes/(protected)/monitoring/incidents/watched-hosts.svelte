<script lang="ts">
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { clock } from "#lib/operations/time.js";
	import { RESOURCE_KINDS, RESOURCE_LABELS } from "#lib/resource/thresholds.js";
	import type { HostWatch } from "#lib/services/capacity.service.js";

	interface Props {
		hosts: { enabled: boolean; id: string; measured: boolean; name: string }[];
		watched: HostWatch[];
	}

	const { hosts, watched }: Props = $props();

	const unread = $derived(
		hosts.filter(
			(host) =>
				host.enabled &&
				!watched.some((watch) => watch.remoteHostId === host.id),
		),
	);

	const kinds = $derived(
		RESOURCE_KINDS.filter((kind) =>
			watched.some((watch) =>
				watch.readings.some((reading) => reading.kind === kind),
			),
		),
	);

	const LEVEL_CLASSES = {
		hard: "text-bad font-semibold",
		ok: "",
		soft: "text-warn font-semibold",
	} as const;
</script>

{#if watched.length + unread.length > 0}
	<PageSection title="Machines now">
		<TableFrame label="Machines now" minWidth="32rem">
			<thead>
				<tr>
					<th class="w-[34%]" scope="col">Machine</th>
					{#each kinds as kind (kind)}
						<th scope="col">{RESOURCE_LABELS[kind]}</th>
					{/each}
					<th scope="col">Read at</th>
				</tr>
			</thead>
			<tbody>
				{#each watched as watch (watch.remoteHostId ?? "local")}
					<tr class="tabular-nums">
						<th scope="row"><TableName name={watch.name} /></th>
						{#each kinds as kind (kind)}
							{const reading = $derived(
								watch.readings.find((candidate) => candidate.kind === kind),
							)}
							<td class={reading ? LEVEL_CLASSES[reading.level] : ""}
								>{reading ? `${reading.percent}%` : ""}</td
							>
						{/each}
						<td>{clock(new Date(watch.at))}</td>
					</tr>
				{/each}
				{#each unread as host (host.id)}
					<tr>
						<th scope="row"><TableName name={host.name} /></th>
						<td class="text-text-subtle" colspan={kinds.length + 1}>
							{host.measured
								? "No reading yet, its agent hasn't answered lately"
								: "Not measured without a Homerun agent"}
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	</PageSection>
{/if}
