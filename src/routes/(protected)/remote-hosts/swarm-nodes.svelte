<script lang="ts">
	import { Tags, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import ConfirmForm from "#lib/components/delivery/confirm-form.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { NodeEnrollmentSummary } from "#lib/dto/node-enrollment-dto.js";
	import type { SwarmNodeInfo } from "#lib/services/docker.service.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import NodeLabelsDialog from "./node-labels-dialog.svelte";

	const {
		enrollments,
		nodes,
	}: { enrollments: NodeEnrollmentSummary[]; nodes: SwarmNodeInfo[] } =
		$props();

	let removeNode = $state<ReturnType<typeof ConfirmForm>>();
	let labelsOpen = $state(false);
	let labelsNodeId = $state<string | null>(null);
	const labelsNode = $derived(
		nodes.find((node) => node.id === labelsNodeId) ?? null,
	);

	function editLabels(nodeId: string) {
		labelsNodeId = nodeId;
		labelsOpen = true;
	}

	function resourcesOf(node: SwarmNodeInfo): string {
		return `${node.cpus} CPU, ${(node.memoryBytes / 1024 ** 3).toFixed(1)} GB, ${node.architecture}`;
	}

	function labelsOf(node: SwarmNodeInfo): string {
		return Object.entries(node.labels)
			.map(([key, value]) => `${key}=${value}`)
			.join(", ");
	}

	function stateOf(node: SwarmNodeInfo): string {
		const state = node.state === "ready" ? "Online" : node.state;
		return node.availability === "active"
			? state
			: `${state}, ${node.availability}`;
	}

	function roles(enrollment: NodeEnrollmentSummary): string {
		return [
			enrollment.buildServer ? "build server" : null,
			enrollment.swarmNode ? "swarm node" : null,
		]
			.filter(Boolean)
			.join(" and ");
	}
</script>

{#if enrollments.length > 0}
	<PageSection
		class="gap-2"
		description="Their command was made but not run yet."
		title="Waiting to join"
	>
		<TableFrame label="Waiting to join" minWidth="28rem">
			<thead>
				<tr>
					<th class="w-[34%]" scope="col">Server</th>
					<th class="w-[28%]" scope="col">Joins as</th>
					<th class="w-[22%]" scope="col">Expires</th>
					<th class="w-[16%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each enrollments as enrollment (enrollment.id)}
					<tr data-row>
						<th scope="row">
							<span class="text-text font-semibold"
								>{enrollment.name ?? "Unnamed server"}</span
							>
						</th>
						<td class="first-letter:uppercase">{roles(enrollment)}</td>
						<td>{new Date(enrollment.expiresAt).toLocaleTimeString()}</td>
						<td class="text-right!">
							<form
								action="?/revokeEnrollment"
								method="POST"
								{@attach enhanced(
									enhanceToast({
										error: "Couldn't revoke the command.",
										loading: "Revoking the command",
										success: "Command revoked.",
									}),
								)}
							>
								<input
									name="enrollmentId"
									type="hidden"
									value={enrollment.id}
								/>
								<Button type="submit" variant="outline">Revoke</Button>
							</form>
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	</PageSection>
{/if}

{#if nodes.length > 0}
	<PageSection
		class="gap-2"
		description="The machines services with replicas are spread over."
		title="Swarm nodes"
	>
		<TableFrame label="Swarm nodes">
			<thead>
				<tr>
					<th class="w-[26%]" scope="col">Node</th>
					<th class="w-[16%]" scope="col">Status</th>
					<th class="w-[16%]" scope="col">Role</th>
					<th class="w-[20%]" scope="col">Resources</th>
					<th class="w-[16%]" scope="col">Labels</th>
					<th class="w-[6%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each nodes as node (node.id)}
					<tr data-row>
						<th scope="row">
							<TableName detail={node.address} name={node.hostname} />
						</th>
						<td>
							<State
								label={stateOf(node)}
								tone={node.state === "ready" ? "ok" : "bad"}
							/>
						</td>
						<td class="first-letter:uppercase"
							>{node.role}{node.leader ? ", leader" : ""}</td
						>
						<td>{resourcesOf(node)}</td>
						<td>
							<span class="font-mono text-[0.8125rem] wrap-anywhere"
								>{labelsOf(node)}</span
							>
						</td>
						<td class="text-right!">
							<RowMenu label="Actions for {node.hostname}">
								<DropdownMenu.Item onSelect={() => editLabels(node.id)}>
									<Tags class="size-4" />
									Edit labels
								</DropdownMenu.Item>
								{#if node.role !== "manager"}
									<DropdownMenu.Item
										onSelect={() => removeNode?.ask(node.id, node.hostname)}
										variant="destructive"
									>
										<Trash2 class="size-4" />
										Remove
									</DropdownMenu.Item>
								{/if}
							</RowMenu>
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	</PageSection>
{/if}

<NodeLabelsDialog node={labelsNode} bind:open={labelsOpen} />

<ConfirmForm
	bind:this={removeNode}
	action="?/removeNode"
	confirmLabel="Remove"
	description={() =>
		`Its replicas move to the other nodes. Run "docker swarm leave" on it afterwards, so it stops thinking it's joined.`}
	error="Couldn't remove the node."
	field="nodeId"
	loading={(name) => `Removing ${name}`}
	success="Node removed from the swarm."
	title={(name) => `Remove ${name} from the swarm?`}
/>
