<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import LogExplorer from "#lib/components/log/explorer.svelte";
	import { workloadId } from "#lib/service/state.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();
	const svc = $derived(data.service);

	onMount(() => title.set(`${data.serviceLabel} · Logs`));

	const workload = $derived(workloadId(svc));

	let resolving = $state(false);
</script>

{#if svc.currentStatus === "missing"}
	<Alert title="This service's container is gone" variant="warning">
		It was removed outside Homerun. Clear it to deploy the service again.
		{#snippet actions()}
			<form
				action="?/resolveOrphan"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't clear the missing container.",
						loading: "Clearing the missing container",
						onSettled: () => {
							resolving = false;
						},
						onStart: () => {
							resolving = true;
						},
						success: "Cleared.",
					}),
				)}
			>
				<Button disabled={resolving} type="submit" variant="outline"
					>Clear it</Button
				>
			</form>
		{/snippet}
	</Alert>
{/if}

{#key svc.id}
	<LogExplorer
		deployments={data.deployments}
		downloadHref={resolve(
			"/(protected)/services/[serviceId]/observability/log-history/download",
			{ serviceId: svc.id },
		)}
		history={data.history}
		instanceLabel="Replica"
		streamUrl={workload && svc.currentStatus !== "missing"
			? `${resolve("/(protected)/services/[serviceId]/logs", { serviceId: svc.id })}?${workload}`
			: null}
	/>
{/key}
