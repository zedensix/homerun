<script lang="ts">
	import { CircleCheck, CircleX, MinusCircle } from "@lucide/svelte";

	import HeartbeatStrip from "#lib/components/heartbeat-strip.svelte";

	const { data } = $props();

	const allUp = $derived(
		data.services.length > 0 &&
			data.services.every((svc) => svc.status !== "down"),
	);
	const downCount = $derived(
		data.services.filter((svc) => svc.status === "down").length,
	);
</script>

<svelte:head>
	<title>{data.name} · Status</title>
	<meta content="noindex" name="robots" />
</svelte:head>

<div class="mx-auto max-w-3xl px-4 py-12 md:py-20">
	<header class="mb-10">
		<h1 class="text-text text-[1.75rem] leading-tight font-bold tracking-tight">
			{data.name}
		</h1>
		{#if data.description}
			<p class="text-text-muted mt-2">{data.description}</p>
		{/if}
	</header>

	<p class="section-title mb-8 flex items-center gap-2.5">
		{#if allUp}
			<CircleCheck class="text-ok size-5 shrink-0" />
			All systems operational
		{:else}
			<CircleX class="text-bad size-5 shrink-0" />
			{downCount}
			{downCount === 1 ? "service is" : "services are"} down
		{/if}
	</p>

	{#if data.services.length === 0}
		<p class="text-text-muted">Nothing is being tracked on this page yet.</p>
	{:else}
		<div class="border-border divide-border divide-y border-y">
			{#each data.services as svc (svc.id)}
				<div class="flex items-center gap-4 py-4 {svc.childOf ? 'pl-6' : ''}">
					<div class="min-w-0 flex-1">
						<div class="flex items-center gap-2">
							{#if svc.status === "up"}
								<CircleCheck class="size-4 shrink-0 text-ok" />
							{:else if svc.status === "down"}
								<CircleX class="size-4 shrink-0 text-bad" />
							{:else}
								<MinusCircle class="text-text-subtle size-4 shrink-0" />
							{/if}
							<p class="text-text truncate font-semibold">{svc.name}</p>
						</div>
						<HeartbeatStrip
							beats={svc.beats}
							class="mt-2"
							emptyLabel="No data yet."
							showDetail={false}
						/>
					</div>
					<span class="text-text-muted shrink-0 text-xs tabular-nums">
						{svc.uptimePercent === null ? "—" : `${svc.uptimePercent}%`}
					</span>
				</div>
			{/each}
		</div>
	{/if}

	<footer class="text-text-subtle mt-10 text-xs">
		Updated {data.updatedAt.toLocaleString()}
	</footer>
</div>
