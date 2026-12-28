<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import LoginWallSection from "#lib/components/login-wall-section.svelte";
	import { title } from "#lib/store/title.js";
	import { visibleIn } from "#lib/ui/mode.js";

	import BlockedPathsPanel from "./blocked-paths-panel.svelte";
	import FindingsTable from "./findings-table.svelte";
	import LoginWallPathsPanel from "./login-wall-paths-panel.svelte";
	import ScanHistoryTable from "./scan-history-table.svelte";
	import ScanPanel from "./scan-panel.svelte";

	const { data, form } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Security`));

	const POLL_MS = 3000;

	$effect(() => {
		if (!data.scanning) {
			return;
		}
		const timer = setInterval(() => refreshAll(), POLL_MS);
		return () => clearInterval(timer);
	});

	const latest = $derived(data.scans[0] ?? null);
	const latestOk = $derived(data.scans.find((scan) => scan.status === "ok"));
	const deployed = $derived(Boolean(svc.containerId || svc.swarmServiceId));
</script>

<div class="flex flex-col gap-12">
	<LoginWallSection
		authError={form?.authError}
		dashboardOrigin={data.dashboardOrigin}
		emailSignIn={data.emailSignIn}
		oauthProviders={data.oauthProviders}
		{svc}
		users={data.users}
	/>

	{#if svc.dnsResolvable && (visibleIn(data.uiMode, "service/security#login-wall-paths") || svc.authPaths.length > 0)}
		<LoginWallPathsPanel
			authPaths={svc.authPaths}
			authPathsMode={svc.authPathsMode}
			authRequired={svc.authRequired}
		/>
	{/if}

	{#if visibleIn(data.uiMode, "service/security#blocked-paths") || svc.blockedPaths.length > 0}
		<BlockedPathsPanel
			blockedPageAvailable={data.blockedPageAvailable}
			blockedPaths={svc.blockedPaths}
			dnsResolvable={svc.dnsResolvable}
		/>
	{/if}

	{#if !data.instanceScanEnabled}
		<Alert
			title="Image scanning is turned off for this instance."
			variant="info"
		>
			An admin can turn it back on in

			<a class="text-accent hover:underline" href={resolve("settings/docker")}
				>Settings, Docker</a
			>

			.
		</Alert>
	{:else if !svc.imageScanEnabled}
		<Alert
			title="Image scanning is turned off for this service."
			variant="info"
		>
			Deploys skip the scan. Turn it back on in the
			<a
				class="text-accent hover:underline"
				href={resolve("/(protected)/services/[serviceId]/settings/automation", {
					serviceId: svc.id,
				})}>Automation</a
			>
			section.
		</Alert>
	{/if}

	<ScanPanel
		blockPolicy={data.blockPolicy}
		{deployed}
		canChangeScanPolicy={data.canChangeScanPolicy}
		{latest}
		{latestOk}
		scanning={data.scanning}
	/>

	{#if latestOk}
		<FindingsTable scan={latestOk} />
	{/if}

	{#if data.scans.length > 1}
		<ScanHistoryTable scans={data.scans} />
	{/if}
</div>
