<script lang="ts">
	import { ScrollText } from "@lucide/svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import type { AuditLog } from "#lib/server/db/schema.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	interface Props {
		entries: AuditLog[];
		showActor?: boolean;
	}

	const { entries, showActor = false }: Props = $props();

	const ACTION_LABELS: Record<string, string> = {
		"api.request": "API request",
		"gate.handshake": "Login wall",
	};
</script>

{#if entries.length === 0}
	<EmptyState
		icon={ScrollText}
		subtitle="Every use of a service account's key shows up here."
		title="No activity yet"
	/>
{:else}
	<TableFrame label="Activity" minWidth="44rem">
		<thead>
			<tr>
				<th class="w-[14%]">When</th>
				{#if showActor}<th class="w-[18%]">Account</th>{/if}
				<th class="w-[14%]">What</th>
				<th>Detail</th>
				<th class="w-[10%]">Status</th>
				<th class="w-[16%]">From</th>
			</tr>
		</thead>
		<tbody>
			{#each entries as entry (entry.id)}
				<tr data-row>
					<td title={new Date(entry.createdAt).toLocaleString()}>
						{timeAgo(entry.createdAt)}
					</td>
					{#if showActor}
						<td class="text-text! font-semibold!">
							{entry.actorName}{entry.actorId === null ? " (deleted)" : ""}
						</td>
					{/if}
					<td>{ACTION_LABELS[entry.action] ?? entry.action}</td>
					<td class="font-mono text-xs! wrap-anywhere">{entry.detail}</td>
					<td
						class="tabular-nums {entry.status !== null && entry.status >= 400
							? 'text-bad!'
							: ''}">{entry.status ?? "Unknown"}</td
					>
					<td class="font-mono text-xs! wrap-anywhere"
						>{entry.ipAddress ?? "Unknown"}</td
					>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}
