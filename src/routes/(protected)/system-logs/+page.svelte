<script lang="ts">
	import { resolve } from "$app/paths";
	import { Boxes } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import SettingsShell from "#lib/components/settings/shell.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import State from "#lib/components/status/state.svelte";
	import { getInfraStatus } from "#lib/remote/docker-infra.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import Containers from "./containers.svelte";

	const { data } = $props();

	let clearing = $state(false);

	const status = getInfraStatus();
	const infra = $derived(status.current?.infra ?? []);
</script>

<SettingsShell>
	<SettingsHeading title="System logs" />

	<PageSection title="Containers">
		{#if !status.ready}
			<div class="flex flex-col gap-3">
				{#each [0, 1, 2] as row (row)}
					<Skeleton class="h-12" />
				{/each}
			</div>
		{:else if infra.length === 0}
			<EmptyState
				icon={Boxes}
				subtitle="Homerun isn't running as a Docker Compose service here."
				title="No containers of its own"
			/>
		{:else}
			<Containers
				containers={infra}
				traefikId={status.current?.traefik?.id ?? null}
			/>
		{/if}
	</PageSection>

	<PageSection
		description="What Homerun itself logged as a warning or an error."
		title="Warnings and errors"
	>
		{#snippet action()}
			{#if data.appLogs.length > 0}
				<form
					action="?/clearAppLogs"
					method="POST"
					{@attach enhanced(
						enhanceToast({
							error: "Couldn't clear the application log.",
							loading: "Clearing application log",
							onSettled: () => {
								clearing = false;
							},
							onStart: () => {
								clearing = true;
							},
							success: "Application log cleared.",
						}),
					)}
				>
					<Button disabled={clearing} type="submit" variant="outline">
						{#if clearing}<Spinner />{/if}
						Clear
					</Button>
				</form>
			{/if}
		{/snippet}
		{#if data.appLogs.length === 0}
			<p class="text-text-muted">Nothing logged.</p>
		{:else}
			<ul class="border-border divide-border divide-y border-y">
				{#each data.appLogs as entry (entry.id)}
					<li class="flex flex-col gap-1 py-3">
						<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
							<State
								label={entry.scope ?? "Homerun"}
								title={entry.level === "error" ? "Error" : "Warning"}
								tone={entry.level === "error" ? "bad" : "busy"}
							/>
							{#if entry.serviceId}
								<a
									class="text-accent min-w-0 font-semibold wrap-anywhere hover:underline"
									href={resolve(
										"/(protected)/services/[serviceId]/observability/errors/app-errors",
										{ serviceId: entry.serviceId },
									)}>{entry.serviceName ?? "Deleted service"}</a
								>
							{/if}
							<span class="text-text-subtle ml-auto text-xs"
								>{timeAgo(entry.createdAt)}</span
							>
						</div>
						<p
							class="text-text-muted font-mono text-xs wrap-anywhere whitespace-pre-wrap"
						>
							{entry.message}
						</p>
					</li>
				{/each}
			</ul>
		{/if}
	</PageSection>
</SettingsShell>
