<script lang="ts">
	import { onMount } from "svelte";

	import { title } from "#lib/store/title.js";

	import AutoRedeploySection from "./auto-redeploy-section.svelte";
	import AutoRollbackSection from "./auto-rollback-section.svelte";
	import ImageScanSection from "./image-scan-section.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Automation`));
</script>

<div class="flex flex-col gap-12">
	<AutoRollbackSection {svc} />
	<ImageScanSection {svc} />
	<AutoRedeploySection cronError={form?.cronError} {svc} />
</div>
