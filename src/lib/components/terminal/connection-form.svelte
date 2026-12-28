<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";

	import Field from "#lib/components/settings/field.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import type { TerminalMachine } from "./machine.svelte";

	interface Props {
		machine: TerminalMachine;
		onSaved?: () => void;
	}

	const { machine, onSaved }: Props = $props();

	let saving = $state(false);
</script>

<form
	id="ssh-settings-{machine.id}"
	action="{resolve('terminal')}?/configure"
	class="flex flex-col gap-5"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't save the connection.",
			loading: "Saving the connection",
			onSettled: () => {
				saving = false;
			},
			onStart: () => {
				saving = true;
			},
			onSuccess: () => onSaved?.(),
			success: "Connection saved.",
		}),
	)}
>
	<input name="machineId" type="hidden" value={machine.id} />
	<Field for="host-{machine.id}" label="Host">
		<Input
			id="host-{machine.id}"
			name="host"
			placeholder={machine.id === "local" ? "host.docker.internal" : "10.0.0.5"}
			value={machine.ssh?.host ?? ""}
		/>
	</Field>
	<div class="grid grid-cols-2 gap-4">
		<Field for="user-{machine.id}" label="User">
			<Input
				id="user-{machine.id}"
				name="user"
				placeholder="deploy"
				value={machine.ssh?.user ?? ""}
			/>
		</Field>
		<Field for="port-{machine.id}" label="Port">
			<Input
				id="port-{machine.id}"
				inputmode="numeric"
				name="port"
				placeholder="22"
				value={machine.ssh?.port === 22 ? "" : (machine.ssh?.port ?? "")}
			/>
		</Field>
	</div>
	<p class="text-text-subtle text-xs">
		{#if machine.ssh?.hostKey}
			Trusts the host key <span class="font-mono break-all"
				>{machine.ssh.hostKey.slice(0, 40)}</span
			>. Clear the host and the user to turn this terminal off.
		{:else}
			The host key is kept on the first connection and checked on every one
			after.
		{/if}
	</p>
	<div><Button disabled={saving} type="submit">Save changes</Button></div>
</form>
