<script lang="ts">
	import { resolve } from "$app/paths";
	import { Input } from "@zedensix/ui/input";

	import Alert from "#lib/components/alert.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import State from "#lib/components/status/state.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import CrowdsecServer from "./crowdsec-server.svelte";

	const { data } = $props();

	let enabled = $derived(data.ipBans.enabled);
</script>

{#if !data.published}
	<Alert variant="warning">
		Blocked requests aren't counted and bans aren't enforced until Traefik's
		dynamic config directory is set.
	</Alert>
{/if}

<PageSection title="IP bans">
	{#snippet description()}
		An address that keeps asking for blocked paths is shut out of every service.
		The banned ones are under
		<a
			class="text-accent font-semibold hover:underline"
			href={resolve("/(protected)/monitoring/blocked")}>Blocked IPs</a
		>.
	{/snippet}
	<SettingsForm
		id="ip-ban-settings"
		action="?/updateIpBans"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the IP ban settings.",
				loading: "Saving IP ban settings",
				success: "IP ban settings saved.",
			}),
		)}
	>
		<SettingsFields>
			<SettingsField for="threshold" label="Blocked requests">
				<Input
					id="threshold"
					max="1000"
					min="1"
					name="threshold"
					placeholder={String(data.defaults.threshold)}
					type="number"
					value={data.ipBans.threshold}
				/>
			</SettingsField>
			<SettingsField for="windowMinutes" label="Within (minutes)">
				<Input
					id="windowMinutes"
					max={data.maxWindowMinutes}
					min="1"
					name="windowMinutes"
					placeholder={String(data.defaults.windowMinutes)}
					type="number"
					value={data.ipBans.windowMinutes}
				/>
			</SettingsField>
			<SettingsField
				for="durationHours"
				hint="0 bans for good"
				label="Ban for (hours)"
			>
				<Input
					id="durationHours"
					max="8760"
					min="0"
					name="durationHours"
					placeholder={String(data.defaults.durationHours)}
					type="number"
					value={data.ipBans.durationHours}
				/>
			</SettingsField>
		</SettingsFields>
		<SettingsToggles>
			<SettingsToggle
				hint="Off still blocks the paths. Private addresses and requests through Cloudflare are never banned"
				id="enabled"
				label="Ban addresses that keep hitting blocked paths"
				name="enabled"
				bind:checked={enabled}
			/>
			<SettingsToggle
				checked={data.ipBans.meanMode}
				hint="Asking for a secret (.env, an SSH key, a SQL dump) gets a realistic fake file"
				id="meanMode"
				label="Mean mode"
				name="meanMode"
			/>
			<SettingsToggle
				checked={data.ipBans.disrespectMode}
				hint="The fake secrets are insults, and so is every other blocked page"
				id="disrespectMode"
				label="Disrespect mode"
				name="disrespectMode"
			/>
			<SettingsToggle
				checked={data.ipBans.autoReportAbuse}
				hint="Sends the network's abuse contact the address, when it was banned and what it asked for"
				id="autoReportAbuse"
				label="Email the abuse contact automatically"
				name="autoReportAbuse"
			/>
		</SettingsToggles>
	</SettingsForm>
</PageSection>

<PageSection
	description="Bans what CrowdSec and its community blocklist catch in Traefik's access log, on every service."
	title="Built-in CrowdSec"
>
	<SettingsForm
		id="crowdsec-builtin"
		action="?/updateCrowdsecBuiltin"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't change the built-in CrowdSec.",
				loading: "Applying CrowdSec, Traefik restarts",
				success: "Built-in CrowdSec saved.",
			}),
		)}
	>
		<SettingsToggles>
			<SettingsToggle
				checked={data.crowdsec.builtin}
				hint="Saving restarts Traefik, a few seconds without routing"
				id="crowdsecBuiltin"
				label="Run CrowdSec with a Traefik bouncer"
				name="crowdsecBuiltin"
			/>
		</SettingsToggles>
		{#if data.crowdsec.builtin}
			{#await data.crowdsecRunning then running}
				<State
					label={running ? "Running" : "Its container isn't running"}
					tone={running ? "ok" : "bad"}
				/>
			{/await}
		{/if}
	</SettingsForm>
</PageSection>

{#if !data.crowdsec.builtin}
	<CrowdsecServer
		machineId={data.crowdsec.machineId ?? ""}
		passwordSet={data.crowdsec.passwordSet}
		url={data.crowdsec.url ?? ""}
	/>
{/if}
