<script lang="ts" module>
	import type { ContainerStatus } from "#lib/types.js";

	export interface ChannelRow {
		environment: "canary" | "stable";
		hostname: string | null;
		/** The service behind it, null until its first deploy. */
		id: string | null;
		name: string;
		ref: string | null;
		status: ContainerStatus | null;
	}
</script>

<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import StatusBadge from "#lib/components/status/badge.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { rows }: { rows: ChannelRow[] } = $props();

	const LABELS = { canary: "Canary", stable: "Stable" } as const;

	let deploying = $state<string | null>(null);
</script>

<TableFrame label="Release channels" minWidth="0">
	<thead>
		<tr>
			<th class="w-[44%]" scope="col">Channel</th>
			<th class="w-[20%]" scope="col">Status</th>
			<th class="w-[24%] max-md:hidden" scope="col">Runs</th>
			<th class="w-[12%]" scope="col"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each rows as row (row.environment)}
			<tr>
				<th scope="row">
					<TableName
						detail={row.hostname ?? row.name}
						href={row.id
							? resolve("/(protected)/services/[serviceId]", {
									serviceId: row.id,
								})
							: undefined}
						name={LABELS[row.environment]}
					/>
				</th>
				<td
					>{#if row.status}<StatusBadge status={row.status} />{/if}</td
				>
				<td class="wrap-anywhere max-md:hidden">{row.ref ?? ""}</td>
				<td>
					<form
						class="flex justify-end"
						action="?/deploy"
						method="POST"
						{@attach enhanced(
							enhanceToast({
								error: `Couldn't deploy ${row.environment}.`,
								loading: `Queueing a ${row.environment} deploy`,
								onSettled: () => {
									deploying = null;
								},
								onStart: () => {
									deploying = row.environment;
								},
								success: `${LABELS[row.environment]} deploy queued.`,
							}),
						)}
					>
						<input name="environment" type="hidden" value={row.environment} />
						<Button
							disabled={deploying !== null}
							type="submit"
							variant="outline">Deploy</Button
						>
					</form>
				</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>
