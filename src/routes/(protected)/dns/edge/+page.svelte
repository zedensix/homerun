<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { ArrowLeft, ArrowRightLeft, Split } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PanelHeader from "#lib/components/panel-header.svelte";
	import SelectAllRow from "#lib/components/select-all-row.svelte";
	import { ListSelection } from "#lib/list/selection.svelte.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	const PHASE_LABELS = {
		direct: "Direct",
		pangolin: "Through Pangolin",
		preparing: "Checking",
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

<div class="flex flex-col gap-6">
	<p class="text-text-muted text-sm">
		Move hostnames from Pangolin to this server's public address{data.publicIp
			? ` (${data.publicIp})`
			: ""}, a few at a time. First remap a domain: every hostname under it gets
		its own record, still pointing at Pangolin, and its wildcard goes. Then each
		hostname you move gets its certificate while Pangolin still serves it, is
		checked through the public address, and only then has its record moved.
		Moving one back points its record at Pangolin again. Once every hostname is
		direct, turn Pangolin off.
	</p>

	{#if !data.pangolin}
		<EmptyState
			icon={ArrowRightLeft}
			subtitle="Nothing goes through Pangolin, so there's nothing to move off it."
			title="Pangolin isn't on"
		/>
	{:else}
		<section class="panel rounded-md">
			<PanelHeader
				description="A domain's wildcard sends every name under it to Pangolin, so no single hostname can move until each has a record of its own."
				title="Domains"
			/>
			<ul class="divide-border divide-y">
				{#each data.domains as domain (domain.id)}
					<li
						class="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
					>
						<div class="min-w-0">
							<p class="text-text font-medium">{domain.name}</p>
							<p class="text-text-muted text-xs">
								{domain.wildcard
									? `Wildcard still there. A remap gives these ${domain.hosts.length} names a record: ${domain.hosts.join(", ") || "none"}. Any other name under it stops resolving.`
									: "No wildcard: each hostname moves on its own."}
							</p>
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
								<Button size="sm" type="submit" variant="outline">
									<Split class="size-4" />
									Remap without wildcard
								</Button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		</section>

		<section class="flex flex-col gap-3">
			<div class="flex flex-wrap items-center justify-end gap-2">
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
						size="sm"
						type="submit"
						variant="outline"
					>
						<ArrowLeft class="size-4" />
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
					<Button disabled={selection.count === 0} size="sm" type="submit">
						<ArrowRightLeft class="size-4" />
						Move {selection.count} selected
					</Button>
				</form>
			</div>

			<SelectAllRow
				noun="hostnames"
				{selection}
				visibleCount={selectable.length}
			/>
			<div class="panel overflow-x-auto rounded-md">
				<table class="w-full text-sm">
					<thead>
						<tr
							class="border-border text-text-muted border-b text-left text-xs"
						>
							<th class="w-10 px-3 py-2"></th>
							<th class="px-3 py-2 font-medium">Hostname</th>
							<th class="px-3 py-2 font-medium">Routed by</th>
							<th class="px-3 py-2 font-medium">State</th>
							<th class="px-3 py-2 font-medium">Last check</th>
						</tr>
					</thead>
					<tbody>
						{#each data.hosts as host (host.hostname)}
							<tr
								class="border-border/60 hover:bg-surface-2 border-b align-top"
							>
								<td class="px-3 py-2.5">
									<Checkbox
										aria-label="Select {host.hostname}"
										checked={selection.has(host.hostname)}
										disabled={!selectable.includes(host)}
										onCheckedChange={() => selection.toggle(host.hostname)}
									/>
								</td>
								<td class="text-text px-3 py-2.5 font-medium">
									{host.hostname}
									{#if !host.domain}
										<p class="text-text-subtle text-xs">
											No domain on the DNS page covers it
										</p>
									{/if}
								</td>
								<td class="text-text-muted px-3 py-2.5 text-xs">
									{host.owner ?? "Only Pangolin: recreate it in Homerun first"}
								</td>
								<td class="px-3 py-2.5">
									<span
										class={[
											"rounded-full px-2 py-0.5 text-[0.65rem] font-semibold",
											host.phase === "direct"
												? "bg-emerald-500/10 text-emerald-500"
												: host.phase === "preparing"
													? "bg-amber-500/10 text-amber-500"
													: "bg-surface-2 text-text-subtle",
										]}
									>
										{PHASE_LABELS[host.phase]}
									</span>
								</td>
								<td class="text-text-muted px-3 py-2.5 text-xs">
									{host.error ?? (host.phase === "preparing" ? "Waiting" : "")}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	{/if}
</div>
