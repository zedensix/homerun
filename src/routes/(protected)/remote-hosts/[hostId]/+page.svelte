<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import ActionRow from "#lib/components/delivery/action-row.svelte";
	import Fact from "#lib/components/delivery/fact.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();
	const host = $derived(data.host);

	onMount(() => title.set(host.name));

	let toggling = $state(false);
	let updating = $state(false);
</script>

{#if data.agentStatus && !data.agentStatus.reachable}
	<Alert title="The agent isn't answering.">{data.agentStatus.error}</Alert>
{/if}

<PageSection class="gap-2" title="Details">
	<dl>
		<Fact label="Connection">
			{host.kind === "agent" ? "Homerun Agent" : "Docker socket"}
		</Fact>
		<Fact label="Address">
			<span class="font-mono text-[0.8125rem]"
				>{host.kind === "agent" ? host.agentUrl : host.dockerHost}</span
			>
		</Fact>
		{#if data.agentStatus?.reachable}
			<Fact label="Agent version">{data.agentStatus.version}</Fact>
		{/if}
	</dl>
</PageSection>

<PageSection class="gap-2" title="Actions">
	<div>
		{#if data.updateAvailable}
			<form
				action="?/upgrade"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't update the agent.",
						loading: `Updating the agent to v${data.instanceVersion}`,
						onSettled: () => {
							updating = false;
						},
						onStart: () => {
							updating = true;
						},
						success: (result) =>
							`The agent is restarting on v${result?.version ?? data.instanceVersion}, once any build it runs finishes.`,
					}),
				)}
			>
				<ActionRow
					description="Restarts the agent once its builds finish. One installed before self-update needs the installer run again."
					title="Update the agent to v{data.instanceVersion}"
				>
					<Button disabled={updating} type="submit">Update</Button>
				</ActionRow>
			</form>
		{/if}
		<form
			action="?/setEnabled"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't change the host.",
					loading: host.enabled ? "Disabling the host" : "Enabling the host",
					onSettled: () => {
						toggling = false;
					},
					onStart: () => {
						toggling = true;
					},
					success: (result) =>
						result?.enabled ? "Host enabled." : "Host disabled.",
				}),
			)}
		>
			<input name="enabled" type="hidden" value={String(!host.enabled)} />
			<ActionRow
				description={host.enabled
					? "No new build or workstation starts on it. What runs there keeps running."
					: "Services pinned to it fail their build until it's enabled again."}
				title={host.enabled ? "Disable this host" : "Enable this host"}
			>
				<Button disabled={toggling} type="submit" variant="outline">
					{host.enabled ? "Disable" : "Enable"}
				</Button>
			</ActionRow>
		</form>
	</div>
</PageSection>
