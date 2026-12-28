<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Textarea } from "@zedensix/ui/textarea";

	import Field from "#lib/components/delivery/field.svelte";
	import ResponsiveDialog from "#lib/components/responsive-dialog.svelte";
	import { formatNodeLabels } from "#lib/deploy/swarm-placement.js";
	import type { SwarmNodeInfo } from "#lib/services/docker.service.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	let {
		node,
		open = $bindable(false),
	}: { node: SwarmNodeInfo | null; open?: boolean } = $props();

	let pending = $state(false);
</script>

<ResponsiveDialog
	description="A service's placement rules match these."
	size="md"
	title={node ? `Labels of ${node.hostname}` : "Node labels"}
	bind:open
>
	{#if node}
		<form
			action="?/setNodeLabels"
			class="flex flex-col gap-5"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the labels.",
					loading: `Saving ${node.hostname}'s labels`,
					onSettled: () => {
						pending = false;
					},
					onStart: () => {
						pending = true;
					},
					onSuccess: () => {
						open = false;
					},
					success: "Labels saved.",
				}),
			)}
		>
			<input name="nodeId" type="hidden" value={node.id} />
			<Field for="node-labels" label="Labels">
				<Textarea
					id="node-labels"
					class="font-mono text-[0.8125rem]"
					name="labels"
					placeholder={"env=staging\nzone=eu-west"}
					rows={5}
					value={formatNodeLabels(node.labels)}
				/>
				{#snippet hint()}
					One <code>key=value</code> per line. A service constrained to
					<code>env==staging</code> only runs on nodes labelled
					<code>env=staging</code>.
				{/snippet}
			</Field>
			<div class="flex justify-end">
				<Button disabled={pending} type="submit">Save labels</Button>
			</div>
		</form>
	{/if}
</ResponsiveDialog>
