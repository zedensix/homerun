<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { ArrowRightLeft } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { ListSelection } from "#lib/list/selection.svelte.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	const PHASES = {
		direct: { label: "On this server", tone: "ok" },
		pangolin: { label: "Through Pangolin", tone: "off" },
		preparing: { label: "Checking", tone: "busy" },
	} as const;

	const selectable = $derived(
		data.hosts.filter((host) => host.owner || host.phase !== "pangolin"),
	);
	const selection = new ListSelection(() =>
		selectable.map((host) => host.hostname),
	);

	$effect(() => {
		if (!data.hosts.some((host) => host.phase === "preparing")) {
			return;
		}
		const timer = setInterval(() => refreshAll(), 10_000);
		return () => clearInterval(timer);
	});

	function done(result: unknown): string {
		return result && typeof result === "object" && "done" in result
			? String(result.done)
			: "Done.";
	}
</script>

<div class="page">
	<PageHeader
		description={data.publicIp
			? `Move addresses from Pangolin to this server's own, ${data.publicIp}, a few at a time.`
			: "Move addresses from Pangolin to this server's own, a few at a time."}
		title="Move off Pangolin"
	/>

	{#if !data.pangolin}
		<EmptyState
			icon={ArrowRightLeft}
			subtitle="Nothing goes through Pangolin, so there's nothing to move."
			title="Pangolin isn't on"
		/>
	{:else}
		<PageSection
			description="A wildcard sends every name to Pangolin. Split it so each address gets its own record."
			title="1. Split the wildcards"
		>
			<ul class="border-border divide-border divide-y border-y">
				{#each data.domains as domain (domain.id)}
					<li class="flex flex-wrap items-center justify-between gap-3 py-4">
						<div class="flex min-w-0 flex-col gap-0.5">
							<span class="text-text font-semibold">{domain.name}</span>
							<span class="text-text-subtle text-xs">
								{domain.wildcard
									? `Gets a record: ${domain.hosts.join(", ") || "none"}. Any other name under it stops working.`
									: "No wildcard, its addresses can move."}
							</span>
						</div>
						{#if domain.wildcard}
							<form
								action="?/remap"
								method="POST"
								{@attach enhanced(
									enhanceToast({
										error: `Couldn't remap ${domain.name}.`,
										loading: `Remapping ${domain.name}`,
										success: done,
									}),
								)}
							>
								<input name="domainId" type="hidden" value={domain.id} />
								<Button type="submit" variant="outline">Split it</Button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		</PageSection>

		<PageSection
			description="Each one keeps working through Pangolin until its certificate is ready here. When all have moved, turn Pangolin off."
			title="2. Move the addresses"
		>
			{#snippet action()}
				<div class="flex flex-wrap gap-2">
					<form
						action="?/back"
						method="POST"
						{@attach enhanced(
							enhanceToast({
								error: "Couldn't move them back.",
								loading: "Pointing them at Pangolin again",
								onSuccess: () => selection.clear(),
								success: done,
							}),
						)}
					>
						{#each selection.ids as hostname (hostname)}
							<input name="hostname" type="hidden" value={hostname} />
						{/each}
						<Button
							disabled={selection.count === 0}
							type="submit"
							variant="outline"
						>
							Back to Pangolin
						</Button>
					</form>
					<form
						action="?/move"
						method="POST"
						{@attach enhanced(
							enhanceToast({
								error: "Couldn't start the move.",
								loading: "Asking for their certificates",
								onSuccess: () => selection.clear(),
								success: done,
							}),
						)}
					>
						{#each selection.ids as hostname (hostname)}
							<input name="hostname" type="hidden" value={hostname} />
						{/each}
						<Button disabled={selection.count === 0} type="submit">
							{selection.count === 0
								? "Move here"
								: `Move ${selection.count} here`}
						</Button>
					</form>
				</div>
			{/snippet}
			<TableFrame label="Addresses">
				<thead>
					<tr>
						<th class="w-[6%]" scope="col">
							<Checkbox
								aria-label="Select all hostnames"
								checked={selection.allVisible}
								indeterminate={selection.count > 0 && !selection.allVisible}
								onCheckedChange={() => selection.toggleAllVisible()}
							/>
						</th>
						<th class="w-[34%]" scope="col">Address</th>
						<th class="w-[34%]" scope="col">Used by</th>
						<th class="w-[26%]" scope="col">Status</th>
					</tr>
				</thead>
				<tbody>
					{#each data.hosts as host (host.hostname)}
						<tr data-row>
							<td>
								<Checkbox
									aria-label="Select {host.hostname}"
									checked={selection.has(host.hostname)}
									disabled={!selectable.includes(host)}
									onCheckedChange={() => selection.toggle(host.hostname)}
								/>
							</td>
							<th class="text-text font-semibold wrap-anywhere" scope="row">
								{host.hostname}
								{#if !host.domain}
									<span class="text-text-subtle block text-xs font-normal"
										>Its domain isn't added to DNS</span
									>
								{/if}
							</th>
							<td>
								{host.owner
									? host.owner.charAt(0).toUpperCase() + host.owner.slice(1)
									: "Only Pangolin, recreate it here first"}
							</td>
							<td>
								<State
									label={PHASES[host.phase].label}
									tone={PHASES[host.phase].tone}
								/>
								{#if host.error}
									<span class="text-bad mt-0.5 block text-xs">{host.error}</span
									>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
		</PageSection>
	{/if}
</div>
