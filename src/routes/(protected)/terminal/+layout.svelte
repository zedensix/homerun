<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Key, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";

	import CopyBox from "#lib/components/copy/box.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";

	const { children, data } = $props();

	const active = $derived(page.params.machineId ?? data.machines[0]?.id ?? "");
	const tabs = $derived(
		data.machines.map((machine, index) => ({
			hasWarning: machine.ssh === null,
			href:
				index === 0
					? resolve("terminal")
					: resolve("/(protected)/terminal/[machineId]", {
							machineId: machine.id,
						}),
			id: machine.id,
			label: machine.name,
		})),
	);

	let keyOpen = $state(false);
</script>

<div class="page min-h-full">
	<PageHeader
		description="A shell on this server or a remote host."
		title="Terminal"
	>
		{#snippet actions()}
			<Button
				onclick={() => {
					keyOpen = true;
				}}
				variant="outline"><Key class="size-4" />SSH key</Button
			>
			<Button href={resolve("remote-hosts/new")}
				><Plus class="size-4" />Add a server</Button
			>
		{/snippet}
	</PageHeader>

	<TabNav {active} {tabs}>{@render children()}</TabNav>
</div>

<Dialog.Root bind:open={keyOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>SSH key</Dialog.Title>
			<Dialog.Description>
				Run the command on each machine, as the user you connect as. Homerun
				keeps the private half encrypted.
			</Dialog.Description>
		</Dialog.Header>
		<div class="flex min-w-0 flex-col gap-4">
			<div class="flex min-w-0 flex-col gap-1.5">
				<p class="text-text font-semibold">Command</p>
				<CopyBox
					label="Copy command"
					truncate
					value={`mkdir -p ~/.ssh && echo '${data.publicKey}' >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys`}
				/>
			</div>
			<div class="flex min-w-0 flex-col gap-1.5">
				<p class="text-text font-semibold">Public key</p>
				<CopyBox label="Copy public key" truncate value={data.publicKey} />
			</div>
		</div>
	</Dialog.Content>
</Dialog.Root>
