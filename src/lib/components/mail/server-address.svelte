<script lang="ts">
	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import PageSection from "#lib/components/page/section.svelte";
	import PasswordField from "#lib/components/password/field.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import type { MailStatus } from "#lib/services/mail.service.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { queuedJobToast } from "#lib/ui/job-toast.js";

	interface Props {
		relay: {
			hasPassword: boolean;
			host: string | null;
			port: number | null;
			user: string | null;
		};
		status: MailStatus;
	}

	const { relay, status }: Props = $props();

	let hostname = $derived(status.hostname ?? "");
	let relayPassword = $state("");
	let savingHost = $state(false);
	let savingRelay = $state(false);
</script>

<PageSection
	description="Every domain's MX record points at it. Its own DNS record and certificate are made for you."
	title="Hostname"
>
	<form
		id="mail-hostname"
		class="sm:w-1/2"
		action="?/setHostname"
		method="POST"
		{@attach enhanced(
			queuedJobToast({
				error: "Couldn't change the hostname.",
				loading: "Saving the hostname",
				onSettled: () => {
					savingHost = false;
				},
				onStart: () => {
					savingHost = true;
				},
				success: "Hostname saved, the container is being updated.",
			}),
		)}
	>
		<label class={labelClass} for="mailHostname">Hostname</label>
		<input
			id="mailHostname"
			class={inputClass}
			autocomplete="off"
			name="hostname"
			placeholder={status.suggestedHostname || "mail.example.com"}
			bind:value={hostname}
		/>
	</form>
	<div><SaveButton form="mail-hostname" pending={savingHost} /></div>
</PageSection>

<PageSection
	description="Sends through another mail provider, when yours blocks port 25. Add its servers to each domain's SPF record too. Leave the host empty to send directly."
	title="Outbound relay"
>
	<form
		id="mail-relay"
		class="grid gap-6 sm:grid-cols-2 xl:grid-cols-4"
		action="?/setRelay"
		method="POST"
		{@attach enhanced(
			queuedJobToast({
				error: "Couldn't save the relay.",
				loading: "Saving the relay",
				onSettled: () => {
					savingRelay = false;
				},
				onStart: () => {
					savingRelay = true;
				},
				onSuccess: () => {
					relayPassword = "";
				},
				success: "Relay saved, the container is being updated.",
			}),
		)}
	>
		<div>
			<label class={labelClass} for="mailRelayHost">Host</label>
			<input
				id="mailRelayHost"
				class={inputClass}
				autocomplete="off"
				name="relayHost"
				placeholder="smtp.relay.example"
				value={relay.host ?? ""}
			/>
		</div>
		<div>
			<label class={labelClass} for="mailRelayPort">Port</label>
			<input
				id="mailRelayPort"
				class={inputClass}
				max="65535"
				min="1"
				name="relayPort"
				placeholder="587"
				type="number"
				value={relay.port ?? ""}
			/>
		</div>
		<div>
			<label class={labelClass} for="mailRelayUser">Username</label>
			<input
				id="mailRelayUser"
				class={inputClass}
				autocomplete="off"
				name="relayUser"
				placeholder="None"
				value={relay.user ?? ""}
			/>
		</div>
		<PasswordField
			autocomplete="new-password"
			id="mailRelayPassword"
			label="Password"
			name="relayPassword"
			placeholder={relay.hasPassword ? "Saved, leave empty to keep it" : "None"}
			bind:value={relayPassword}
		/>
	</form>
	<div><SaveButton form="mail-relay" pending={savingRelay} /></div>
</PageSection>
