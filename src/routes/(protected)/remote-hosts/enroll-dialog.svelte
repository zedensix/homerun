<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { untrack } from "svelte";

	import CopyBox from "#lib/components/copy/box.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import SwitchRow from "#lib/components/delivery/switch-row.svelte";
	import ResponsiveDialog from "#lib/components/responsive-dialog.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	let {
		open = $bindable(false),
		swarmMode,
	}: { open?: boolean; swarmMode: boolean } = $props();

	let command = $state<string | null>(null);
	let buildServer = $state(true);
	let swarmNode = $state(false);

	$effect(() => {
		if (open) {
			command = null;
			buildServer = true;
			swarmNode = untrack(() => swarmMode);
		}
	});
</script>

<ResponsiveDialog
	description="One command on a fresh Linux server, and it joins this one."
	size="md"
	title="Add a server"
	bind:open
>
	{#if command}
		<div class="flex flex-col gap-4">
			<p class="text-text-muted">
				Run this as root on the server. It works once and expires in an hour.
			</p>
			<CopyBox label="Copy command" value={command} />
			<p class="text-text-subtle text-xs">
				The two servers have to reach each other, on port 7420 for builds. Add
				<code>--address=&lt;ip&gt;</code> if the server has several addresses.
			</p>
		</div>
	{:else}
		<form
			action="?/enroll"
			class="flex flex-col gap-5"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't create the enrollment.",
					loading: "Creating the enrollment",
					onSuccess: (result) => {
						command =
							(result as { command?: string } | undefined)?.command ?? null;
					},
					success: "Enrollment command ready.",
				}),
			)}
		>
			<Field for="enroll-name" label="Name" optional>
				<Input
					id="enroll-name"
					name="name"
					placeholder="The server's hostname"
				/>
			</Field>
			<div>
				<SwitchRow
					class="border-y py-4"
					hint="Git builds and workstations can run on it."
					id="enroll-build-server"
					label="Build server"
					name="buildServer"
					bind:checked={buildServer}
				/>
				<SwitchRow
					disabled={!swarmMode}
					hint={swarmMode
						? "Services with replicas can run on it."
						: "Turn on swarm mode in Settings, Docker first."}
					id="enroll-swarm-node"
					label="Swarm node"
					name="swarmNode"
					bind:checked={swarmNode}
				/>
			</div>
			<div class="flex justify-end">
				<Button disabled={!(buildServer || swarmNode)} type="submit">
					Generate command
				</Button>
			</div>
		</form>
	{/if}
</ResponsiveDialog>
