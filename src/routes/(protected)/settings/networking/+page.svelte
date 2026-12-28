<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { getSetupStatus } from "#lib/remote/setup.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	const setup = getSetupStatus();
	const issues = $derived(setup.current?.issuesByField ?? {});
</script>

<SettingsForm
	id="traefik-settings"
	action="?/updateTraefik"
	{@attach enhanced(
		enhanceToast({
			error: "Check the form for errors.",
			loading: "Saving Traefik settings",
			success: (data) =>
				(data?.traefikDetail as string | null) ?? "Traefik settings saved.",
		}),
	)}
>
	<SettingsFields>
		<SettingsField
			for="traefikAcmeEmail"
			hint="For certificate notices. A new one restarts Traefik, a few seconds without routing"
			label="ACME account email"
		>
			<Input
				id="traefikAcmeEmail"
				name="traefikAcmeEmail"
				placeholder={data.envDefaults.traefikAcmeEmail ?? "admin@example.com"}
				type="email"
				value={data.settings.traefikAcmeEmail ?? ""}
			/>
		</SettingsField>
		<SettingsField for="traefikEntrypoint" label="Entrypoint">
			<Input
				id="traefikEntrypoint"
				name="traefikEntrypoint"
				placeholder={data.envDefaults.traefikEntrypoint}
				type="text"
				value={data.settings.traefikEntrypoint ?? ""}
			/>
		</SettingsField>
		<SettingsField for="traefikCertResolver" label="Certificate resolver">
			<Input
				id="traefikCertResolver"
				name="traefikCertResolver"
				placeholder={data.envDefaults.traefikCertResolver}
				type="text"
				value={data.settings.traefikCertResolver ?? ""}
			/>
		</SettingsField>
		<SettingsField
			for="traefikDynamicConfigDir"
			hint="The path mounted into the Traefik container. Unset, your own certificates are stored but never served"
			issue={issues.traefikDynamicConfigDir}
			label="Dynamic config directory"
		>
			<Input
				id="traefikDynamicConfigDir"
				name="traefikDynamicConfigDir"
				placeholder={data.envDefaults.traefikDynamicConfigDir ?? "unset"}
				type="text"
				value={data.settings.traefikDynamicConfigDir ?? ""}
			/>
		</SettingsField>
	</SettingsFields>
	<SettingsToggles>
		<SettingsToggle
			checked={data.settings.traefikHttpCache}
			hint="Loads a cache plugin into Traefik on its next start. Nothing is cached until a service turns it on"
			id="traefikHttpCache"
			label="HTTP cache"
			name="traefikHttpCache"
		/>
	</SettingsToggles>
</SettingsForm>
