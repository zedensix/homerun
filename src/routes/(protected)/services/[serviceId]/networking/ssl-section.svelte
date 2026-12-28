<script lang="ts">
	import { Textarea } from "@zedensix/ui/textarea";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { domainHosts, isUnderDomain } from "#lib/service/domains.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		baseDomain: string;
		behindPangolin: boolean;
		certResolver: string | null;
		submitting: boolean;
		svc: {
			customSslCertEnc: string | null;
			customSslKeyEnc: string | null;
			dnsResolvable: boolean;
			domains: string[];
		};
	}

	let {
		baseDomain,
		behindPangolin,
		certResolver,
		submitting = $bindable(),
		svc,
	}: Props = $props();

	const outsideDomains = $derived(
		domainHosts(svc.domains).filter(
			(domain) => !isUnderDomain(domain, baseDomain),
		),
	);
	const certEditable = $derived(
		svc.dnsResolvable && !behindPangolin && outsideDomains.length > 0,
	);
</script>

{#snippet description()}
	{#if behindPangolin}
		Pangolin serves the public certificates, Traefik only encrypts the way from
		the tunnel.
	{:else if !certResolver}
		Domains under {baseDomain} can't get a public certificate, so browsers warn about
		Traefik's own one.
	{:else}
		Every domain gets its certificate automatically, from the
		<code>{certResolver}</code> resolver.
	{/if}
{/snippet}

{#if svc.dnsResolvable}
	<PageSection class="gap-7" {description} title="SSL">
		{#if certEditable}
			<SettingsForm
				id="service-ssl"
				action="?/updateSsl"
				disabled={submitting}
				submitLabel="Save certificate"
				{@attach enhanced(
					enhanceToast({
						error: "Check the certificate and try again.",
						loading: "Saving the certificate",
						onSettled: () => {
							submitting = false;
						},
						onStart: () => {
							submitting = true;
						},
						success: "Saved. Redeploy for it to take effect.",
					}),
				)}
			>
				<p class="text-text-muted">
					You can bring your own certificate for
					<strong class="text-text">{outsideDomains.join(", ")}</strong>. It
					needs <code>TRAEFIK_DYNAMIC_CONFIG_DIR</code> and Traefik's file provider,
					and applies on the next deploy.
				</p>
				<SettingsFields>
					<SettingsField for="customSslCert" label="Certificate (PEM)">
						<Textarea
							class="resize-none font-mono"
							id="customSslCert"
							name="customSslCert"
							placeholder={svc.customSslCertEnc
								? "Unchanged"
								: "-----BEGIN CERTIFICATE-----"}
							rows={4}
						/>
					</SettingsField>
					<SettingsField for="customSslKey" label="Private key (PEM)">
						<Textarea
							class="resize-none font-mono"
							id="customSslKey"
							name="customSslKey"
							placeholder={svc.customSslKeyEnc
								? "Unchanged"
								: "-----BEGIN PRIVATE KEY-----"}
							rows={4}
						/>
					</SettingsField>
				</SettingsFields>
				{#if svc.customSslCertEnc}
					<SettingsToggles>
						<SettingsToggle
							checked={false}
							hint="Goes back to the automatic one, whatever is pasted above."
							id="clearSsl"
							label="Remove the stored certificate"
							name="clearSsl"
						/>
					</SettingsToggles>
				{/if}
			</SettingsForm>
		{/if}
	</PageSection>
{/if}
