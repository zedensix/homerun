<script lang="ts">
	import { onMount } from "svelte";

	import { defaultHostname } from "#lib/service/domains.js";
	import { title } from "#lib/store/title.js";

	import NetworkSection from "./network-section.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Network`));
</script>

<NetworkSection
	errors={form?.errors as Record<string, string[]> | undefined}
	publicHost={defaultHostname(svc.slug, data.stackSlug, data.serviceDomain)}
	submittedValues={form?.portsValues as Record<string, string> | undefined}
	{svc}
/>
