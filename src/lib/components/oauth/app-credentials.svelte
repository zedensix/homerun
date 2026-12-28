<script lang="ts">
	import SettingsValueList from "#lib/components/settings/value-list.svelte";

	interface Props {
		clientId: string;
		clientSecret?: string | null;
		endpointBase: string;
		issuer: string;
	}

	const {
		clientId,
		clientSecret = null,
		endpointBase,
		issuer,
	}: Props = $props();

	const values = $derived([
		{ label: "Client ID", value: clientId },
		...(clientSecret
			? [
					{
						hint: "Shown once. Copy it into the app now: Homerun only keeps a hash.",
						label: "Client secret",
						value: clientSecret,
					},
				]
			: []),
		{
			label: "Discovery URL",
			value: `${issuer}/.well-known/openid-configuration`,
		},
		{ label: "Issuer", value: issuer },
		{
			label: "Authorization endpoint",
			value: `${endpointBase}/oauth2/authorize`,
		},
		{ label: "Token endpoint", value: `${endpointBase}/oauth2/token` },
		{ label: "Userinfo endpoint", value: `${endpointBase}/oauth2/userinfo` },
		{ label: "JWKS URI", value: `${endpointBase}/jwks` },
		{ label: "Scopes", value: "openid profile email groups" },
	]);
</script>

<SettingsValueList {values} />
