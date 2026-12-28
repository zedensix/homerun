<script lang="ts" module>
	export interface TerminalMachine {
		detail: string | null;
		id: string;
		name: string;
		ssh: {
			host: string;
			hostKey: string | null;
			port: number;
			user: string;
		} | null;
	}
</script>

<script lang="ts">
	import { resolve } from "$app/paths";
	import { Maximize, Settings2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";

	import State from "#lib/components/status/state.svelte";
	import WebTerminal from "#lib/components/web-terminal.svelte";

	import ConnectionForm from "./connection-form.svelte";

	const { machine }: { machine: TerminalMachine } = $props();

	const SESSION_ROUTES = {
		close: "/(protected)/terminal/session/[sessionId]/close",
		input: "/(protected)/terminal/session/[sessionId]/input",
		resize: "/(protected)/terminal/session/[sessionId]/resize",
		stream: "/(protected)/terminal/session/[sessionId]/stream",
	} as const;

	let block = $state<HTMLElement>();
	let connected = $state(false);
	let settingsOpen = $state(false);

	const address = $derived(
		machine.ssh
			? `${machine.ssh.user}@${machine.ssh.host}${machine.ssh.port === 22 ? "" : `:${machine.ssh.port}`}`
			: undefined,
	);

	async function toggleFullScreen() {
		if (document.fullscreenElement) {
			await document.exitFullscreen();
		} else {
			await block?.requestFullscreen();
		}
	}
</script>

<section
	bind:this={block}
	class="border-border bg-side flex min-h-100 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border fullscreen:rounded-none fullscreen:border-0"
	aria-label="Terminal on {machine.name}"
>
	{#if machine.ssh}
		<div
			class="border-border flex items-center gap-2 border-b py-1 pr-1.5 pl-4.25"
		>
			<div class="min-w-0 flex-1" title={address}>
				<State
					label={connected
						? `Connected as ${machine.ssh.user}`
						: "Not connected"}
					tone={connected ? "ok" : "off"}
				/>
			</div>
			<Button
				class="text-text-muted"
				aria-label="Connection settings"
				onclick={() => {
					settingsOpen = true;
				}}
				size="icon"
				title="Connection settings"
				variant="ghost"><Settings2 class="size-4" /></Button
			>
			<Button
				class="text-text-muted"
				aria-label="Full screen"
				onclick={toggleFullScreen}
				size="icon"
				title="Full screen"
				variant="ghost"><Maximize class="size-4" /></Button
			>
		</div>
		<div class="relative min-h-0 flex-1">
			<div
				class="absolute inset-0 flex flex-col [&_.xterm-scrollable-element]:bg-side! [&_.xterm-viewport]:bg-side!"
			>
				{#key address}
					<WebTerminal
						class="min-h-0 flex-1"
						onState={(state) => (connected = state.connected)}
						openUrl={resolve("/(protected)/terminal/[machineId]/open", {
							machineId: machine.id,
						})}
						sessionUrl={(action, sessionId) =>
							resolve(SESSION_ROUTES[action], { sessionId })}
					/>
				{/key}
			</div>
		</div>
	{:else}
		<div class="flex w-full max-w-md flex-col gap-5 p-5">
			<div class="flex flex-col gap-1">
				<h2 class="section-title">Connect to {machine.name}</h2>
				<p class="text-text-muted">
					Homerun signs in over SSH with its own key, which the user needs to
					trust first.
				</p>
			</div>
			<ConnectionForm {machine} />
		</div>
	{/if}
</section>

<Dialog.Root bind:open={settingsOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>Connection settings</Dialog.Title>
			<Dialog.Description>
				{machine.detail
					? `${machine.name}, ${machine.detail}`
					: `How Homerun reaches ${machine.name}.`}
			</Dialog.Description>
		</Dialog.Header>
		<ConnectionForm
			{machine}
			onSaved={() => {
				settingsOpen = false;
			}}
		/>
	</Dialog.Content>
</Dialog.Root>
