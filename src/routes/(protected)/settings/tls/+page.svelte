<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { Textarea } from "@zedensix/ui/textarea";

	import Alert from "#lib/components/alert.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatDate } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	const certificate = $derived(data.certificate);
	const daysLeft = $derived(
		certificate?.expiresAt
			? Math.floor(
					(new Date(certificate.expiresAt).getTime() - Date.now()) / 86_400_000,
				)
			: null,
	);

	let removeOpen = $state(false);
	let removeForm = $state<HTMLFormElement>();
</script>

{#if data.behindPangolin}
	<Alert variant="info">
		This instance is behind Pangolin, which serves the certificates visitors
		see. A certificate here only secures the hop from the tunnel to Traefik.
	</Alert>
{/if}
{#if !data.dynamicConfigDir}
	<Alert variant="warning">
		Set Traefik's dynamic config directory first: without it a certificate can't
		be installed.
	</Alert>
{/if}

{#if certificate}
	<TableFrame label="Installed certificate" minWidth="32rem">
		<thead>
			<tr>
				<th class="w-2/5">Hostnames</th>
				<th class="w-1/4">Issued by</th>
				<th class="w-1/4">Expires</th>
				<th class="w-1/10"><span class="sr-only">Actions</span></th>
			</tr>
		</thead>
		<tbody>
			<tr data-row>
				<th scope="row"><TableName name={certificate.names.join(", ")} /></th>
				<td class="text-text-muted">{certificate.issuer ?? "Unknown"}</td>
				<td>
					{#if daysLeft !== null && daysLeft < 0}
						<State label="Expired" tone="bad" />
					{:else if daysLeft !== null && daysLeft < 30}
						<State label="In {daysLeft} days" tone="busy" />
					{:else}
						<span class="text-text-muted"
							>{formatDate(certificate.expiresAt)}</span
						>
					{/if}
				</td>
				<td class="text-right">
					<RowMenu label="Certificate actions">
						<DropdownMenu.Item
							onclick={() => (removeOpen = true)}
							variant="destructive">Remove</DropdownMenu.Item
						>
					</RowMenu>
				</td>
			</tr>
		</tbody>
	</TableFrame>
	<form
		action="?/remove"
		bind:this={removeForm}
		class="hidden"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't remove the certificate.",
				loading: "Removing the certificate",
				success:
					"Certificate removed. Redeploy services to go back to Let's Encrypt.",
			}),
		)}
	></form>
	{#if data.coveredServices.length > 0}
		<form
			action="?/redeployCovered"
			class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't queue the redeploys.",
					loading: "Queueing redeploys",
					success: (result) =>
						`${(result as { redeployed?: number } | undefined)?.redeployed ?? 0} redeploy(s) queued.`,
				}),
			)}
		>
			<p class="text-text-muted min-w-0 flex-1">
				{data.coveredServices.map((svc) => svc.name).join(", ")} still
				{data.coveredServices.length === 1 ? "asks" : "ask"} Let's Encrypt for a certificate
				until the next deploy.
			</p>
			<Button type="submit" variant="outline">Redeploy</Button>
		</form>
	{/if}
{/if}

<PageSection
	description="Served for the base domain and its subdomains instead of Let's Encrypt."
	title={certificate ? "Replace the certificate" : "Your own certificate"}
>
	<SettingsForm
		id="instance-certificate"
		action="?/install"
		disabled={!data.dynamicConfigDir}
		submitLabel="Install"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't install the certificate.",
				loading: "Installing the certificate",
				reset: true,
				success: (result) =>
					`Installed for ${(result as { installed?: string } | undefined)?.installed ?? "the instance"}.`,
			}),
		)}
	>
		<SettingsFields>
			<SettingsField
				for="cert"
				hint="PEM, the certificate first, then any intermediates"
				label="Certificate"
			>
				<Textarea
					class="font-mono text-xs"
					id="cert"
					name="cert"
					placeholder={"-----BEGIN CERTIFICATE-----\n…\n-----END CERTIFICATE-----"}
					required
					rows={8}
				/>
			</SettingsField>
			<SettingsField for="key" hint="Stored encrypted" label="Private key">
				<Textarea
					class="font-mono text-xs"
					id="key"
					name="key"
					placeholder={"-----BEGIN PRIVATE KEY-----\n…\n-----END PRIVATE KEY-----"}
					required
					rows={8}
				/>
			</SettingsField>
		</SettingsFields>
		<p class="text-text-subtle text-xs">
			On Cloudflare: SSL/TLS, Origin Server, Create Certificate for your domain
			and <code>*.example.com</code>, then set the mode to Full (strict).
			Services on those hostnames switch over at their next deploy.
		</p>
	</SettingsForm>
</PageSection>

<ConfirmDialog
	bind:open={removeOpen}
	confirmLabel="Remove"
	description="Traefik goes back to Let's Encrypt for these hostnames once their services are redeployed. Behind Cloudflare's proxy with Full (strict), visitors may see errors until then."
	onConfirm={() => removeForm?.requestSubmit()}
	title="Remove the instance certificate"
/>
