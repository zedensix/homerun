<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { untrack } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import DangerRow from "#lib/components/data/danger-row.svelte";
	import DomainLinkFields from "#lib/components/dns/link-fields.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	const link = $state(
		untrack(() => ({
			autoRecords: data.domain.autoRecords,
			connectionId: data.domain.connectionId ?? "",
			dnsChallenge: data.domain.dnsChallenge,
			followPublicIp: data.domain.followPublicIp,
			target: data.domain.target ?? "",
			zone: data.domain.zoneId
				? `${data.domain.zoneId}|${data.domain.zoneName ?? data.domain.name}`
				: "",
		})),
	);

	const domainHref = $derived(
		resolve("/(protected)/dns/domains/[domainId]", {
			domainId: data.domain.id,
		}),
	);

	let saving = $state(false);
	let confirming = $state(false);
	let removeForm = $state<HTMLFormElement>();
</script>

<div class="page">
	<PageHeader
		description={data.target
			? `New records point at ${data.target}.`
			: "New records have nowhere to point at yet."}
		title={data.domain.name}
	/>

	<PageSection title="Settings">
		<form
			id="domain-settings"
			class="flex flex-col gap-6"
			action="{domainHref}?/updateDomain"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the domain.",
					loading: "Saving the domain",
					onSettled: () => {
						saving = false;
					},
					onStart: () => {
						saving = true;
					},
					success: "Domain saved.",
				}),
			)}
		>
			<DomainLinkFields
				baseDomain={data.baseDomain}
				connections={data.connections}
				values={link}
			/>
		</form>
		<div><SaveButton form="domain-settings" pending={saving} /></div>
	</PageSection>

	<PageSection title="Danger zone">
		<div>
			<DangerRow
				description="Its records stay at the provider. Homerun stops managing them."
				title="Remove this domain"
			>
				<form
					bind:this={removeForm}
					action="{resolve('dns')}?/deleteDomain"
					method="POST"
					{@attach enhanced(
						enhanceToast({
							error: "Couldn't remove the domain.",
							loading: "Removing the domain",
							onSuccess: () => goto(resolve("dns")),
							success: "Domain removed.",
						}),
					)}
				>
					<input name="domainId" type="hidden" value={data.domain.id} />
					<Button
						onclick={() => {
							confirming = true;
						}}
						type="button"
						variant="destructive">Remove domain</Button
					>
				</form>
			</DangerRow>
		</div>
	</PageSection>
</div>

<ConfirmDialog
	bind:open={confirming}
	confirmLabel="Remove"
	description="Homerun stops managing its records. Nothing is deleted at the provider."
	onConfirm={() => removeForm?.requestSubmit()}
	title="Remove {data.domain.name}?"
/>
