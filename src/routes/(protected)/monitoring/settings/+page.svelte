<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import { onMount } from "svelte";

	import CheckBox from "#lib/components/check-box.svelte";
	import DetailColumns from "#lib/components/operations/detail-columns.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { title } from "#lib/store/title.js";
	import {
		OTEL_COLLECTOR_HOST,
		OTEL_GRPC_PORT,
		OTEL_HTTP_PORT,
	} from "#lib/tracing/env.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	onMount(() => title.set("Monitoring · Settings"));

	let saving = $state(false);
	let savingLogs = $state(false);

	const facts = $derived([
		{
			label: "Container",
			value: data.status.running ? "Running" : "Not running",
		},
		{
			label: "OTLP over HTTP",
			mono: true,
			value: `http://${OTEL_COLLECTOR_HOST}:${OTEL_HTTP_PORT}`,
		},
		{
			label: "OTLP over gRPC",
			mono: true,
			value: `${OTEL_COLLECTOR_HOST}:${OTEL_GRPC_PORT}`,
		},
		{ label: "Exports to", mono: true, value: data.status.appOrigin },
	]);
</script>

<div class="page">
	<PageHeader
		description="How long Homerun keeps traces and logs."
		title="Traces and logs"
	/>

	<DetailColumns {facts} title="Collector">
		<PageSection title="Traces">
			<SettingsForm
				id="tracing-settings"
				action="?/save"
				disabled={saving}
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't save the tracing settings.",
						loading: "Saving the tracing settings",
						onSettled: () => {
							saving = false;
						},
						onStart: () => {
							saving = true;
						},
						success: (result) =>
							result?.collectorEnabled
								? "Tracing settings saved. The collector is running."
								: "Tracing settings saved. The collector is off.",
					}),
				)}
			>
				<CheckBox
					checked={data.status.enabled}
					helperText="Receives traces from services on the Homerun network. A service opts in from its own Traces page."
					id="collectorEnabled"
					label="Run the OpenTelemetry collector"
					name="collectorEnabled"
				/>
				<Fields>
					<Field for="retentionDays" label="Keep traces for (days)">
						<Input
							id="retentionDays"
							max={data.limits.max}
							min={data.limits.min}
							name="retentionDays"
							required
							type="number"
							value={String(data.status.retentionDays)}
						/>
					</Field>
				</Fields>
			</SettingsForm>
		</PageSection>

		<PageSection
			description="Every service's output is copied here, so it outlives the container that wrote it."
			title="Logs"
		>
			<SettingsForm
				id="log-settings"
				action="?/saveLogs"
				disabled={savingLogs}
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't save the log retention.",
						loading: "Saving the log retention",
						onSettled: () => {
							savingLogs = false;
						},
						onStart: () => {
							savingLogs = true;
						},
						success: "Log retention saved.",
					}),
				)}
			>
				<Fields>
					<Field for="logRetentionDays" label="Keep logs for (days)">
						<Input
							id="logRetentionDays"
							max={data.logLimits.max}
							min={data.logLimits.min}
							name="logRetentionDays"
							required
							type="number"
							value={String(data.logRetentionDays)}
						/>
					</Field>
				</Fields>
			</SettingsForm>
		</PageSection>
	</DetailColumns>
</div>
