<script lang="ts">
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";

	import CheckBox from "#lib/components/check-box.svelte";
	import { inputClass, labelClass } from "#lib/components/form-styles.js";
	import type { DnsConnectionSummary } from "#lib/dto/dns/connection-dto.js";
	import { getConnectionZones } from "#lib/remote/dns.remote.js";

	interface Props {
		baseDomain: string;
		connections: DnsConnectionSummary[];
		onZonePicked?: (zoneName: string) => void;
		values: {
			autoRecords: boolean;
			connectionId: string;
			dnsChallenge: boolean;
			followPublicIp: boolean;
			target: string;
			zone: string;
		};
	}

	const { baseDomain, connections, onZonePicked, values }: Props = $props();

	const zones = $derived(
		values.connectionId ? getConnectionZones(values.connectionId) : null,
	);
	const connectionLabel = $derived(
		connections.find((connection) => connection.id === values.connectionId)
			?.name ?? "Not managed by Homerun",
	);
	const zoneLabel = $derived(
		values.zone ? (values.zone.split("|")[1] ?? values.zone) : "Pick a zone",
	);
</script>

<div class="grid gap-6 sm:grid-cols-2">
	<div>
		<p class={labelClass}>DNS provider</p>
		<SelectRoot
			name="connectionId"
			onValueChange={() => {
				values.zone = "";
			}}
			type="single"
			bind:value={values.connectionId}
		>
			<SelectTrigger class="w-full" aria-label="DNS provider"
				>{connectionLabel}</SelectTrigger
			>
			<SelectContent>
				<SelectItem label="Not managed by Homerun" value="" />
				{#each connections as connection (connection.id)}
					<SelectItem
						label="{connection.name} ({connection.providerName})"
						value={connection.id}
					/>
				{/each}
			</SelectContent>
		</SelectRoot>
		<p class="text-text-subtle mt-1.5 text-xs">
			Without one, you add the domain's records yourself.
		</p>
	</div>

	{#if values.connectionId}
		<div>
			<p class={labelClass}>Zone</p>
			{#if !zones || zones.loading}
				<p class="text-text-muted">Listing the zones</p>
			{:else if zones.current?.error}
				<p class="text-bad">{zones.current.error}</p>
			{:else}
				<SelectRoot
					name="zone"
					onValueChange={(value) => onZonePicked?.(value.split("|")[1] ?? "")}
					type="single"
					bind:value={values.zone}
				>
					<SelectTrigger class="w-full" aria-label="Zone"
						>{zoneLabel}</SelectTrigger
					>
					<SelectContent>
						{#each zones.current?.zones ?? [] as zone (zone.id)}
							<SelectItem label={zone.name} value="{zone.id}|{zone.name}" />
						{/each}
					</SelectContent>
				</SelectRoot>
			{/if}
		</div>
	{/if}

	<div class={{ hidden: values.connectionId && values.followPublicIp }}>
		<label class={labelClass} for="domain-target">Records point at</label>
		<input
			class={inputClass}
			id="domain-target"
			name="target"
			placeholder={baseDomain || "203.0.113.10"}
			bind:value={values.target}
		/>
		<p class="text-text-subtle mt-1.5 text-xs">
			An IP, or a hostname that already reaches this server.{baseDomain
				? ` Empty means ${baseDomain}.`
				: ""}
		</p>
	</div>
</div>

<div class="border-border border-t">
	<CheckBox
		helperText="Adds and removes the record of each service under this domain as you deploy and delete it."
		id="autoRecords"
		label="Manage service records"
		name="autoRecords"
		bind:checked={values.autoRecords}
	/>
	{#if values.connectionId}
		<CheckBox
			helperText="Records move by themselves when the address changes, for a home connection without a fixed IP."
			id="followPublicIp"
			label="Follow this server's public IP"
			name="followPublicIp"
			bind:checked={values.followPublicIp}
		/>
		<CheckBox
			helperText="One wildcard certificate for the whole domain. Needed behind a proxy like Cloudflare's. Services pick it up on their next deploy."
			id="dnsChallenge"
			label="Issue certificates through DNS (DNS-01)"
			name="dnsChallenge"
			bind:checked={values.dnsChallenge}
		/>
	{/if}
</div>
