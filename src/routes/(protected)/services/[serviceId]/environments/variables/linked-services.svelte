<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import PageSection from "#lib/components/page/section.svelte";
	import StatusBadge from "#lib/components/status/badge.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import UnlinkDialog, {
		type UnlinkTarget,
	} from "#lib/components/unlink-dialog.svelte";
	import type { ContainerStatus } from "#lib/types.js";

	interface LinkedService {
		id: string;
		keys: string[];
		name: string;
		slug: string;
		status: ContainerStatus;
	}

	interface Props {
		dependsOn: LinkedService[];
		name: string;
		serviceId: string;
		usedBy: LinkedService[];
	}

	const { dependsOn, name, serviceId, usedBy }: Props = $props();

	let unlinkOpen = $state(false);
	let unlink = $state<UnlinkTarget | null>(null);

	const rows = $derived([
		...dependsOn.map((service) => ({ needs: true, service })),
		...usedBy.map((service) => ({ needs: false, service })),
	]);

	function askUnlink({ needs, service }: (typeof rows)[number]) {
		const self = { id: serviceId, name };
		const other = { id: service.id, name: service.name };
		unlink = needs
			? { from: self, keys: service.keys, to: other }
			: { from: other, keys: service.keys, to: self };
		unlinkOpen = true;
	}
</script>

<PageSection
	description="The services whose variables name each other."
	title="Linked services"
>
	{#if rows.length === 0}
		<p class="text-text-muted">
			None yet. A variable that holds another service's address links the two.
		</p>
	{:else}
		<TableFrame label="Linked services" minWidth="36rem">
			<thead>
				<tr>
					<th class="w-[32%]" scope="col">Service</th>
					<th class="w-[38%]" scope="col">Variables</th>
					<th class="w-[18%]" scope="col">Status</th>
					<th class="w-[12%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each rows as row (`${row.needs}-${row.service.id}`)}
					<tr data-row>
						<th scope="row">
							<TableName
								detail={row.needs
									? "Used by this service"
									: "Uses this service"}
								href={resolve("/(protected)/services/[serviceId]", {
									serviceId: row.service.id,
								})}
								name={row.service.name}
							/>
						</th>
						<td>
							{#if row.service.keys.length > 0}
								<span class="font-mono text-[0.8125rem] wrap-anywhere"
									>{row.service.keys.join(", ")}</span
								>
							{:else}
								None, start order only
							{/if}
						</td>
						<td><StatusBadge status={row.service.status} /></td>
						<td class="text-right">
							<Button
								aria-label="Unlink {row.service.name}"
								onclick={() => askUnlink(row)}
								variant="outline">Unlink</Button
							>
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</PageSection>

<UnlinkDialog link={unlink} bind:open={unlinkOpen} />
