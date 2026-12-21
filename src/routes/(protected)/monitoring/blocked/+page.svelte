<script lang="ts">
	import { Ban, MailWarning, Radar, Undo2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import EmptyState from "#lib/components/empty-state.svelte";
	import EntityToolbar from "#lib/components/entity/toolbar.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import PanelHeader from "#lib/components/panel-header.svelte";
	import { intelSummary } from "#lib/ip/intel.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatDate, timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	let reporting = $state<string | null>(null);
</script>

<div class="space-y-6">
	<section class="panel rounded-md">
		<PanelHeader
			description="Addresses Traefik turns away with a 403 on every service. Notification channels subscribed to IP banned hear about each new one."
			icon={Ban}
			title="Banned addresses"
		/>
		<div class="space-y-4 p-5">
			<EntityToolbar placeholder="Search by address, host or reason…" />
			{#if data.bans.length === 0}
				<EmptyState
					icon={Ban}
					subtitle={data.searching
						? "Nothing banned matches that search."
						: "Addresses that keep requesting blocked paths show up here."}
					title={data.searching ? "No match" : "Nobody is banned"}
				/>
			{:else}
				<div class="space-y-2.5">
					{#each data.bans as ban (ban.ip)}
						<div
							class="border-border flex items-center gap-4 rounded-md border p-4"
						>
							<div class="min-w-0 flex-1">
								<p class="text-text truncate font-mono text-sm font-medium">
									{ban.ip}
								</p>
								<p class="text-text-muted mt-0.5 truncate text-xs">
									{ban.reason}{ban.host ? ` on ${ban.host}` : ""}
								</p>
								<p class="text-text-muted mt-0.5 truncate text-xs">
									{#if !ban.intel}
										Looking up who this is…
									{:else}
										{intelSummary(ban.intel) ??
											"Nothing known about this address"}{ban.intel.networkName
											? ` · ${ban.intel.networkName}`
											: ""}{ban.intel.network ? ` (${ban.intel.network})` : ""}
									{/if}
								</p>
								{#if ban.intel?.abuseEmail}
									<p class="text-text-muted mt-0.5 truncate text-xs">
										Abuse contact:
										<a
											class="text-accent hover:underline"
											href={`mailto:${ban.intel.abuseEmail}`}
										>
											{ban.intel.abuseEmail}
										</a>
										{#if ban.abuseReportedAt}
											· reported {timeAgo(ban.abuseReportedAt)}
										{/if}
									</p>
								{/if}
								{#if ban.userAgent}
									<p
										class="text-text-subtle mt-0.5 truncate font-mono text-xs"
										title={ban.userAgent}
									>
										{ban.userAgent}
									</p>
								{/if}
								<p class="text-text-subtle mt-0.5 text-xs">
									banned {timeAgo(ban.createdAt)} ·
									{ban.expiresAt
										? `until ${formatDate(ban.expiresAt)} ${new Date(ban.expiresAt).toLocaleTimeString()}`
										: "for good"}
								</p>
							</div>
							<div class="flex shrink-0 flex-col gap-2 sm:flex-row">
								{#if ban.intel?.abuseEmail && !ban.abuseReportedAt}
									<form
										action="?/reportAbuse"
										method="POST"
										{@attach enhanced(
											enhanceToast({
												error: "Couldn't send the abuse report.",
												loading: `Reporting ${ban.ip}`,
												onSettled: () => {
													reporting = null;
												},
												onStart: () => {
													reporting = ban.ip;
												},
												success: (result) =>
													`Reported to ${result?.to ?? "the abuse contact"}.`,
											}),
										)}
									>
										<input name="ip" type="hidden" value={ban.ip} />
										<Button
											disabled={!data.smtpEnabled || reporting === ban.ip}
											size="sm"
											title={data.smtpEnabled
												? `Email ${ban.intel.abuseEmail}`
												: "Set up SMTP in Settings → Email first"}
											type="submit"
											variant="outline"
										>
											<MailWarning class="size-4" />
											Report abuse
										</Button>
									</form>
								{/if}
								<form
									action="?/unban"
									method="POST"
									{@attach enhanced(
										enhanceToast({
											error: "Couldn't lift that ban.",
											loading: `Unbanning ${ban.ip}`,
											success: `${ban.ip} unbanned.`,
										}),
									)}
								>
									<input name="ip" type="hidden" value={ban.ip} />
									<Button size="sm" type="submit" variant="outline">
										<Undo2 class="size-4" />
										Unban
									</Button>
								</form>
							</div>
						</div>
					{/each}
				</div>
				<Pagination
					label="bans"
					page={data.page}
					perPage={data.perPage}
					total={data.total}
				/>
			{/if}
		</div>
	</section>

	<section class="panel rounded-md">
		<PanelHeader
			description={`Addresses that requested blocked paths in the last ${data.ipBans.windowMinutes} minutes and aren't banned yet. ${data.ipBans.threshold} requests in that window gets an address banned.`}
			icon={Radar}
			title="Being counted"
		/>
		{#if data.counting.length === 0}
			<p class="text-text-muted px-5 py-4 text-sm">
				No blocked requests in the window.
			</p>
		{:else}
			<div class="overflow-x-auto">
				<table class="w-full text-sm">
					<thead>
						<tr
							class="border-border text-text-muted border-b text-left text-xs uppercase"
						>
							<th class="px-4 py-3 font-medium">Address</th>
							<th class="px-4 py-3 font-medium">Requests</th>
							<th class="hidden px-4 py-3 font-medium md:table-cell"
								>Last asked for</th
							>
							<th class="px-4 py-3 font-medium">Last seen</th>
						</tr>
					</thead>
					<tbody>
						{#each data.counting as address (address.ip)}
							<tr class="border-border/60 border-b last:border-0">
								<td class="text-text px-4 py-3 font-mono">{address.ip}</td>
								<td class="text-text-muted px-4 py-3 tabular-nums">
									{address.hits} / {data.ipBans.threshold}
								</td>
								<td
									class="text-text-muted hidden px-4 py-3 font-mono text-xs break-all md:table-cell"
								>
									{address.host ?? ""}{address.path ?? ""}
									{#if address.userAgent}
										<span class="text-text-subtle block"
											>{address.userAgent}</span
										>
									{/if}
								</td>
								<td
									class="text-text-muted px-4 py-3"
									title={new Date(address.lastAt).toLocaleString()}
								>
									{timeAgo(address.lastAt)}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</div>
