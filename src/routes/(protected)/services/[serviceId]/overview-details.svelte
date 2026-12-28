<script lang="ts">
	import { resolve } from "$app/paths";

	import CopyButton from "#lib/components/copy/button.svelte";
	import { shortImage } from "#lib/deploy/change.js";
	import type { LinkedService } from "#lib/server/service/links.js";
	import { internalUrl, maskUrlPassword } from "#lib/service/link.js";
	import type { RevisionHealth } from "#lib/types.js";
	import { formatMb } from "#lib/ui/metrics-format.js";

	interface Props {
		dependsOn: LinkedService[];
		health: RevisionHealth | null;
		/** The image the service runs, a git build's included; null before its first deploy. */
		image: string | null;
		service: {
			command: string[] | null;
			containerPort: number;
			currentStatus: string;
			envVars: Record<string, string> | null;
			healthcheckDisabled: boolean;
			image: string;
			name: string;
			replicas: number;
			slug: string;
		};
		usage: { cpuPercent: number; memUsedMb: number } | null;
		usedBy: LinkedService[];
	}

	const { dependsOn, health, image, service, usage, usedBy }: Props = $props();

	const HEALTH: Record<RevisionHealth, string> = {
		healthy: "Passing",
		rolled_back: "Failing",
		unhealthy: "Failing",
		watching: "Checking",
	};

	const internal = $derived(
		internalUrl({
			command: service.command,
			containerPort: service.containerPort,
			envVars: service.envVars ?? {},
			image: service.image,
			name: service.name,
			slug: service.slug,
		}),
	);
	const address = $derived(
		maskUrlPassword(internal)
			.replace(/^[a-z+]+:\/\//, "")
			.replace(/^[^@]*@/, "")
			.replace(/[/?].*$/, ""),
	);
	const check = $derived(
		service.healthcheckDisabled ? "Off" : health ? HEALTH[health] : "On",
	);
</script>

{#snippet links(items: LinkedService[])}
	<dd class="flex min-w-0 flex-wrap justify-end gap-x-2">
		{#each items as item, i (item.id)}
			<a
				class="text-accent hover:underline"
				href={resolve("/(protected)/services/[serviceId]", {
					serviceId: item.id,
				})}
				title={item.keys.join(", ") || undefined}
				>{item.name}{i < items.length - 1 ? "," : ""}</a
			>
		{/each}
	</dd>
{/snippet}

<section class="min-w-0">
	<h2 class="section-title">Details</h2>
	<dl class="fact-list mt-1">
		{#if image}
			<div>
				<dt>Image</dt>
				<dd class="min-w-0 truncate font-mono text-xs" title={image}>
					{shortImage(image)}
				</dd>
			</div>
		{/if}
		<div>
			<dt>Internal address</dt>
			<dd class="group/address flex min-w-0 items-center gap-1">
				<span class="truncate font-mono text-xs" title={address}>{address}</span
				>
				<CopyButton class="-mr-1.5" label="internal address" value={internal} />
			</dd>
		</div>
		<div>
			<dt>Health check</dt>
			<dd class={check === "Failing" ? "text-bad" : ""}>{check}</dd>
		</div>
		<div>
			<dt>CPU and memory</dt>
			<dd>
				{usage
					? `${usage.cpuPercent.toFixed(0)}%, ${formatMb(usage.memUsedMb)}`
					: "No reading"}
			</dd>
		</div>
		{#if service.replicas > 1}
			<div>
				<dt>Replicas</dt>
				<dd>{service.replicas}</dd>
			</div>
		{/if}
		{#if dependsOn.length > 0}
			<div>
				<dt>Uses</dt>
				{@render links(dependsOn)}
			</div>
		{/if}
		{#if usedBy.length > 0}
			<div>
				<dt>Used by</dt>
				{@render links(usedBy)}
			</div>
		{/if}
	</dl>
</section>
