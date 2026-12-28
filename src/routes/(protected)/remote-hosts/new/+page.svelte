<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import CommandStrip from "#lib/components/command-strip.svelte";
	import Field from "#lib/components/delivery/field.svelte";
	import TlsFields from "#lib/components/delivery/tls-fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Segmented from "#lib/components/segmented.svelte";
	import { testAgentConnection } from "#lib/remote/remote-hosts.remote.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast, toastError } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("Add a remote host"));

	let kind = $state<"docker" | "agent">("docker");
	let submitting = $state(false);
	let agentUrl = $state("");
	let agentToken = $state("");
	let testing = $state(false);

	async function testCallback() {
		testing = true;
		try {
			await testAgentConnection({
				agentToken: agentToken.trim(),
				agentUrl: agentUrl.trim(),
			});
		} finally {
			testing = false;
		}
	}

	function handleTest() {
		return toast.promise(testCallback(), {
			error: (error) => toastError(error, "Couldn't reach the agent."),
			loading: "Testing the connection",
			success: "Agent reachable, token accepted.",
		});
	}
</script>

<div class="page">
	<PageHeader
		description="For a server that already runs Docker or the agent. A fresh one joins with one command from Remote hosts."
		title="Add a remote host"
	/>

	<form
		action="?/create"
		class="section-card flex flex-col gap-6"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Adding the host",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				onSuccess: () => goto(resolve("remote-hosts"), { refreshAll: true }),
				success: "Remote host added.",
			}),
		)}
	>
		{#if form?.error}
			<p class="text-bad">{form.error}</p>
		{/if}
		<input name="kind" type="hidden" value={kind} />
		<Segmented
			active={kind}
			label="Connection"
			onSelect={(id) => (kind = id === "agent" ? "agent" : "docker")}
			segments={[
				{ id: "docker", label: "Docker socket" },
				{ id: "agent", label: "Homerun Agent" },
			]}
		/>

		<div class="grid gap-6 sm:grid-cols-2">
			<Field for="name" label="Name">
				<Input id="name" name="name" placeholder="build-01" required />
			</Field>
			{#if kind === "agent"}
				<Field
					for="agentUrl"
					hint="As this server sees it. Port 7420 has to be open."
					label="Agent address"
				>
					<Input
						id="agentUrl"
						name="agentUrl"
						placeholder="http://192.168.1.50:7420"
						required
						bind:value={agentUrl}
					/>
				</Field>
				<Field
					for="agentToken"
					hint="What the token command below prints."
					label="Agent token"
				>
					<Input
						id="agentToken"
						name="agentToken"
						required
						type="password"
						bind:value={agentToken}
					/>
				</Field>
			{:else}
				<Field for="dockerHost" label="Docker address">
					<Input
						id="dockerHost"
						name="dockerHost"
						placeholder="tcp://192.168.1.50:2376"
						required
					/>
					{#snippet hint()}
						<code>tcp://host:port</code>, or <code>ssh://user@host</code> through
						this server's own SSH agent.
					{/snippet}
				</Field>
			{/if}
		</div>

		{#if kind === "docker"}
			<TlsFields />
		{/if}

		<div class="flex flex-wrap gap-2">
			<Button disabled={submitting} type="submit">Add host</Button>
			{#if kind === "agent"}
				<Button
					disabled={testing || !(agentUrl.trim() && agentToken.trim())}
					onclick={handleTest}
					type="button"
					variant="outline"
				>
					Test connection
				</Button>
			{/if}
			<Button href={resolve("remote-hosts")} variant="ghost">Cancel</Button>
		</div>
	</form>

	{#if kind === "agent"}
		<PageSection
			description="Run one of these on that server, then the second line to read its token."
			title="Set up the agent"
		>
			<div class="grid gap-6 xl:grid-cols-2">
				<div class="flex min-w-0 flex-col gap-3">
					<h3 class="text-text font-semibold">Linux, with the installer</h3>
					<CommandStrip label="Install" value={data.agentCommands.installer} />
					<CommandStrip
						label="Token"
						value={data.agentCommands.installerToken}
					/>
				</div>
				<div class="flex min-w-0 flex-col gap-3">
					<h3 class="text-text font-semibold">Anywhere Docker runs already</h3>
					<CommandStrip label="Install" value={data.agentCommands.docker} />
					<CommandStrip label="Token" value={data.agentCommands.dockerToken} />
				</div>
			</div>
		</PageSection>
	{/if}
</div>
