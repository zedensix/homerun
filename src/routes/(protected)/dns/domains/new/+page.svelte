<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";

	import DomainLinkFields from "#lib/components/dns/link-fields.svelte";
	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import PageHeader from "#lib/components/page/header.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let name = $state("");
	const link = $state({
		autoRecords: true,
		connectionId: "",
		dnsChallenge: false,
		followPublicIp: false,
		target: "",
		zone: "",
	});
</script>

<div class="page">
	<PageHeader
		description="A domain you own, to give your services addresses under it."
		title="Add a domain"
	/>

	<form
		class="section-card flex flex-col gap-6"
		action="{resolve('dns')}?/addDomain"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't add the domain.",
				loading: "Adding the domain",
				success: "Domain added.",
			}),
		)}
	>
		<div class="sm:w-1/2 sm:pr-3">
			<label class={labelClass} for="domain-name">Domain</label>
			<input
				id="domain-name"
				class={inputClass}
				name="name"
				placeholder="example.com"
				required
				bind:value={name}
			/>
		</div>
		<DomainLinkFields
			baseDomain={data.baseDomain}
			connections={data.connections}
			onZonePicked={(zoneName) => {
				if (!name) {
					name = zoneName;
				}
			}}
			values={link}
		/>
		<div class="flex gap-2">
			<Button type="submit">Add domain</Button>
			<Button href={resolve("dns")} variant="ghost">Cancel</Button>
		</div>
	</form>
</div>
