<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Activity } from "@lucide/svelte";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import CheckBox from "#lib/components/check-box.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Facts from "#lib/components/operations/facts.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import TraceTable from "#lib/components/tracing/table.svelte";
	import { title } from "#lib/store/title.js";
	import { TRACE_SORTS } from "#lib/tracing/list.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { Streamed } from "#lib/ui/streamed.svelte.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();
	const svc = $derived(data.service);

	const listing = new Streamed(
		() => `service:traces:${data.service.id}:${page.url.search}`,
		() => data.listing,
	);

	const none = $derived(listing.current?.total === 0 && !data.searched);

	onMount(() => title.set(`${data.serviceLabel} · Traces`));

	let saving = $state(false);

	const injected = $derived(
		[
			["OTEL_EXPORTER_OTLP_ENDPOINT", data.endpoint],
			["OTEL_EXPORTER_OTLP_PROTOCOL", "http/protobuf"],
			["OTEL_SERVICE_NAME", svc.slug],
			["OTEL_TRACES_EXPORTER", "otlp"],
			["OTEL_RESOURCE_ATTRIBUTES", `homerun.service.id=${svc.id}`],
		].map(([label, value]) => ({ label, mono: true, value })),
	);

	function traceHref(traceId: string): string {
		return resolve(
			"/(protected)/services/[serviceId]/observability/traces/[traceId]",
			{ serviceId: svc.id, traceId },
		);
	}
</script>

{#if svc.tracesEnabled && !data.collectorEnabled}
	<Alert title="The OpenTelemetry collector is off." variant="warning">
		This service's traces go nowhere until an admin turns it on under
		<a class="underline" href={resolve("/(protected)/monitoring/settings")}
			>Monitoring, Settings</a
		>.
	</Alert>
{/if}

{#if none}
	<EmptyState
		icon={Activity}
		subtitle={svc.tracesEnabled
			? "They show up a few seconds after the app sends its first one."
			: "Turn them on below, then redeploy."}
		title="No traces yet"
	/>
{:else}
	<div class="flex flex-col gap-5">
		<EntityToolbar
			placeholder="Filter by name or trace ID"
			quick={{
				key: "status",
				label: "Status",
				options: [
					{ label: "All", value: "" },
					{ label: "With errors", value: "error" },
				],
			}}
			sorts={TRACE_SORTS}
		/>
		{#if listing.failed}
			<p class="text-text-muted py-6">Couldn't load the traces.</p>
		{:else if !listing.current}
			{#each { length: 6 }, i (i)}<Skeleton class="h-9 w-full" />{/each}
		{:else if listing.current.items.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{:else}
			<TraceTable {traceHref} traces={listing.current.items} />
			<Pagination
				label="traces"
				page={listing.current.page}
				perPage={listing.current.perPage}
				total={listing.current.total}
			/>
		{/if}
	</div>
{/if}

<PageSection class="gap-2" title="Trace settings">
	<form
		id="traces-settings"
		action="?/settings"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the trace settings.",
				loading: "Saving the trace settings",
				onSettled: () => {
					saving = false;
				},
				onStart: () => {
					saving = true;
				},
				success: (result) => {
					if (!result?.changed) {
						return "Trace settings saved.";
					}
					return result.tracesEnabled
						? "Traces are on. Redeploy the service to start sending them."
						: "Traces are off. Redeploy the service to stop sending them.";
				},
			}),
		)}
	>
		<CheckBox
			checked={svc.tracesEnabled}
			helperText="From the next deploy, the app's OpenTelemetry SDK reports to Homerun. Traces are kept {data.retentionDays} days."
			id="tracesEnabled"
			label="Collect traces"
			name="tracesEnabled"
		/>
	</form>
	<details>
		<summary
			class="text-text-muted border-border hover:text-text cursor-pointer border-b py-3"
			>Variables it gets</summary
		>
		<Facts facts={injected} />
		<p class="text-text-subtle mt-3 text-xs">
			Variables you set yourself win. The collector also takes OTLP over gRPC on
			port 4317, on the Homerun network only.
		</p>
	</details>
	<div class="pt-5">
		<SaveButton form="traces-settings" pending={saving} />
	</div>
</PageSection>
