<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		machineId: string;
		passwordSet: boolean;
		url: string;
	}

	const { machineId, passwordSet, url }: Props = $props();
</script>

<PageSection
	description="Every ban also goes to a CrowdSec you run elsewhere, so its bouncers drop the address before it gets here."
	title="Your own CrowdSec"
>
	<SettingsForm
		id="crowdsec-settings"
		action="?/updateCrowdsec"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the CrowdSec settings.",
				loading: "Checking the CrowdSec login",
				success: "CrowdSec settings saved.",
			}),
		)}
	>
		<SettingsFields>
			<SettingsField
				for="crowdsecUrl"
				hint="Clear it to stop sending bans"
				label="LAPI URL"
			>
				<Input
					id="crowdsecUrl"
					name="crowdsecUrl"
					placeholder="https://crowdsec.example.com"
					type="url"
					value={url}
				/>
			</SettingsField>
			<SettingsField for="crowdsecMachineId" label="Machine id">
				<Input
					id="crowdsecMachineId"
					name="crowdsecMachineId"
					placeholder="homerun"
					value={machineId}
				/>
			</SettingsField>
			<SettingsField for="crowdsecPassword" label="Machine password">
				<Input
					id="crowdsecPassword"
					autocomplete="new-password"
					name="crowdsecPassword"
					placeholder={passwordSet ? "Unchanged" : ""}
					type="password"
				/>
			</SettingsField>
		</SettingsFields>
		<p class="text-text-subtle text-xs">
			Register the machine there with
			<code class="wrap-anywhere"
				>cscli machines add homerun --password &lt;password&gt;</code
			>. A bouncer key can't add decisions.
		</p>
	</SettingsForm>
</PageSection>
