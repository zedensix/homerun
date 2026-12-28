<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { Button } from "@zedensix/ui/button";

	import CheckBox from "#lib/components/check-box.svelte";
	import Details from "#lib/components/data/details.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import State from "#lib/components/status/state.svelte";
	import type { MailStatus } from "#lib/services/mail.service.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		status: MailStatus;
	}

	const { status }: Props = $props();

	let enabled = $derived(status.enabled);
	let toggling = $state(false);
	let restarting = $state(false);
</script>

<PageSection title="Mail server">
	{#snippet action()}
		{#if status.running}
			<State label="Running" tone="ok" />
		{:else if status.health?.restarting}
			<State
				label="Restarting ({status.health.restartCount} restarts)"
				tone="bad"
			/>
		{:else}
			<State
				label={status.enabled ? "Not running" : "Off"}
				tone={status.enabled ? "bad" : "off"}
			/>
		{/if}
	{/snippet}
	<form
		id="mail-enabled"
		class="border-border border-t"
		action="?/setEnabled"
		method="POST"
		{@attach enhanced(
			queuedJobToast({
				error: "Couldn't change the mail server.",
				loading: "Queueing the change",
				onSettled: () => {
					toggling = false;
				},
				onStart: () => {
					toggling = true;
				},
				success: "The mail server is being reconfigured in the background.",
			}),
		)}
	>
		<CheckBox
			helperText="Opens ports 25, 465, 587 and 993. Turning it off keeps all mail."
			id="mailServerEnabled"
			label="Run the mail server"
			name="enabled"
			bind:checked={enabled}
		/>
	</form>
	<Details
		items={[
			{
				label: "TLS certificate",
				value: status.certificate ? "From Traefik" : "Not found in Traefik",
			},
			{ label: "Container", mono: true, value: status.containerName },
		]}
	/>
	<div class="flex gap-2">
		<SaveButton
			disabled={enabled === status.enabled}
			form="mail-enabled"
			pending={toggling}
		/>
		{#if status.health?.exists}
			<form
				action="?/restart"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't restart the mail server.",
						loading: "Restarting the mail server",
						onComplete: () => refreshAll(),
						onSettled: () => {
							restarting = false;
						},
						onStart: () => {
							restarting = true;
						},
						success: "Mail server restarted.",
					}),
				)}
			>
				<Button disabled={restarting} type="submit" variant="outline">
					Restart
				</Button>
			</form>
		{/if}
	</div>
</PageSection>
