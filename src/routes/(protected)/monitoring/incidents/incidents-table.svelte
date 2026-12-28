<script lang="ts">
	import { resolve } from "$app/paths";

	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { formatTook } from "#lib/operations/time.js";
	import type {
		IncidentLevel,
		ResourceCause,
	} from "#lib/resource/incidents.js";
	import {
		RESOURCE_LABELS,
		type ResourceKind,
	} from "#lib/resource/thresholds.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import type { StateLook } from "#lib/ui/state.js";

	interface Incident {
		causes: ResourceCause[];
		id: string;
		kind: ResourceKind;
		level: IncidentLevel;
		notifications: number;
		peakPercent: number;
		remoteHostId: string | null;
		resolvedAt: Date | null;
		startedAt: Date;
	}

	interface Props {
		hostNames: Map<string, string>;
		incidents: Incident[];
	}

	const { hostNames, incidents }: Props = $props();

	function look(incident: Incident): StateLook {
		return incident.resolvedAt
			? { label: "Over", tone: "off" }
			: { label: "Ongoing", tone: incident.level === "hard" ? "bad" : "busy" };
	}

	function name(incident: Incident): string {
		return `${RESOURCE_LABELS[incident.kind]} past its ${incident.level} limit`;
	}

	function host(incident: Incident): string {
		return incident.remoteHostId
			? (hostNames.get(incident.remoteHostId) ?? "A remote host")
			: "This server";
	}

	function detail(incident: Incident): string {
		const [cause] = incident.causes;
		return cause ? `${host(incident)}, mostly ${cause.label}` : host(incident);
	}

	function lasted(incident: Incident): string {
		const length = formatTook(
			(incident.resolvedAt?.getTime() ?? Date.now()) -
				incident.startedAt.getTime(),
		);
		return incident.resolvedAt ? length : `${length} so far`;
	}

	function href(incident: Incident): string {
		return resolve("/(protected)/monitoring/incidents/[incidentId]", {
			incidentId: incident.id,
		});
	}
</script>

<TableFrame class="max-md:hidden" label="Incidents, newest first">
	<thead>
		<tr>
			<th class="w-[40%]" scope="col">Incident</th>
			<th class="w-[16%]" scope="col">Status</th>
			<th class="w-[12%]" scope="col">Peak</th>
			<th class="w-[18%]" scope="col">Lasted</th>
			<th class="w-[14%]" scope="col">Started</th>
		</tr>
	</thead>
	<tbody>
		{#each incidents as incident (incident.id)}
			<tr data-row>
				<th scope="row">
					<TableName
						detail={detail(incident)}
						href={href(incident)}
						name={name(incident)}
					/>
				</th>
				<td><State {...look(incident)} /></td>
				<td class="tabular-nums">{incident.peakPercent}%</td>
				<td class="whitespace-nowrap tabular-nums">{lasted(incident)}</td>
				<td
					class="whitespace-nowrap"
					title={incident.startedAt.toLocaleString()}
					>{timeAgo(incident.startedAt)}</td
				>
			</tr>
		{/each}
	</tbody>
</TableFrame>

<MobileList
	items={incidents.map((incident) => ({
		detail: detail(incident),
		href: href(incident),
		id: incident.id,
		name: name(incident),
		note: timeAgo(incident.startedAt),
		state: look(incident),
	}))}
/>
