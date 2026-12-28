<script lang="ts" module>
	import type { IpIntel } from "#lib/ip/intel.js";

	export interface BannedAddress {
		abuseReportedAt: Date | null;
		createdAt: Date;
		expiresAt: Date | null;
		host: string | null;
		intel: IpIntel | null;
		ip: string;
		reason: string;
		userAgent: string | null;
	}
</script>

<script lang="ts">
	import { Info, MailWarning, Undo2 } from "@lucide/svelte";
	import * as Dialog from "@zedensix/ui/dialog";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { tick } from "svelte";

	import Facts from "#lib/components/operations/facts.svelte";
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { intelSummary } from "#lib/ip/intel.js";
	import { upcomingLabel } from "#lib/operations/time.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		bans: BannedAddress[];
		smtpEnabled: boolean;
	}

	const { bans, smtpEnabled }: Props = $props();

	let target = $state("");
	let shown = $state<BannedAddress | null>(null);
	let detailsOpen = $state(false);
	let unbanForm = $state<HTMLFormElement | null>(null);
	let reportForm = $state<HTMLFormElement | null>(null);

	async function submit(kind: "report" | "unban", ip: string) {
		target = ip;
		await tick();
		(kind === "report" ? reportForm : unbanForm)?.requestSubmit();
	}

	function who(ban: BannedAddress): string {
		return ban.intel
			? (intelSummary(ban.intel) ?? "Nothing known about it")
			: "Looking up who this is";
	}

	function until(ban: BannedAddress): string {
		return ban.expiresAt ? upcomingLabel(ban.expiresAt) : "For good";
	}
</script>

{#snippet menu(ban: BannedAddress)}
	<RowMenu label="Actions for {ban.ip}">
		<DropdownMenu.Item
			onSelect={() => {
				shown = ban;
				detailsOpen = true;
			}}
		>
			<Info class="size-4" />
			Details
		</DropdownMenu.Item>
		{#if ban.intel?.abuseEmail}
			<DropdownMenu.Item
				disabled={!smtpEnabled || ban.abuseReportedAt !== null}
				onSelect={() => submit("report", ban.ip)}
				title={smtpEnabled
					? `Emails ${ban.intel.abuseEmail}`
					: "Set up email in Settings first"}
			>
				<MailWarning class="size-4" />
				{ban.abuseReportedAt
					? `Reported ${timeAgo(ban.abuseReportedAt)}`
					: "Report abuse"}
			</DropdownMenu.Item>
		{/if}
		<DropdownMenu.Item onSelect={() => submit("unban", ban.ip)}>
			<Undo2 class="size-4" />
			Unban
		</DropdownMenu.Item>
	</RowMenu>
{/snippet}

<TableFrame class="max-md:hidden" label="Banned addresses">
	<thead>
		<tr>
			<th class="w-[34%]" scope="col">Address</th>
			<th class="w-[30%]" scope="col">Reason</th>
			<th class="w-[14%]" scope="col">Banned</th>
			<th class="w-[16%]" scope="col">Until</th>
			<th class="w-[6%]" scope="col"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each bans as ban (ban.ip)}
			<tr class="*:py-2.5!" data-row>
				<th scope="row"><TableName detail={who(ban)} name={ban.ip} /></th>
				<td class="wrap-anywhere">
					{ban.reason}
					{#if ban.host}
						<span class="text-text-subtle block text-xs">on {ban.host}</span>
					{/if}
				</td>
				<td
					class="whitespace-nowrap"
					title={new Date(ban.createdAt).toLocaleString()}
					>{timeAgo(ban.createdAt)}</td
				>
				<td class="whitespace-nowrap">{until(ban)}</td>
				<td class="text-right">{@render menu(ban)}</td>
			</tr>
		{/each}
	</tbody>
</TableFrame>

<MobileList
	items={bans.map((ban) => ({
		detail: ban.reason,
		id: ban.ip,
		name: ban.ip,
		note: until(ban),
	}))}
>
	{#snippet trailing(item)}
		{const ban = $derived(bans.find((candidate) => candidate.ip === item.id))}
		{#if ban}{@render menu(ban)}{/if}
	{/snippet}
</MobileList>

<form
	bind:this={unbanForm}
	action="?/unban"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't lift that ban.",
			loading: `Unbanning ${target}`,
			success: `${target} unbanned.`,
		}),
	)}
>
	<input name="ip" type="hidden" value={target} />
</form>
<form
	bind:this={reportForm}
	action="?/reportAbuse"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't send the abuse report.",
			loading: `Reporting ${target}`,
			success: (result) => `Reported to ${result?.to ?? "the abuse contact"}.`,
		}),
	)}
>
	<input name="ip" type="hidden" value={target} />
</form>

<Dialog.Root bind:open={detailsOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>{shown?.ip}</Dialog.Title>
		</Dialog.Header>
		{#if shown}
			<Facts
				facts={[
					{ label: "Who", value: who(shown) },
					{ label: "Network name", value: shown.intel?.networkName },
					{ label: "Network", mono: true, value: shown.intel?.network },
					{ label: "Reason", value: shown.reason },
					{ label: "Service", value: shown.host },
					{ label: "User agent", mono: true, value: shown.userAgent },
					{
						href: `mailto:${shown.intel?.abuseEmail}`,
						label: "Abuse contact",
						value: shown.intel?.abuseEmail,
					},
					{
						label: "Reported",
						value: shown.abuseReportedAt
							? timeAgo(shown.abuseReportedAt)
							: null,
					},
					{
						label: "Until",
						value: shown.expiresAt?.toLocaleString() ?? "For good",
					},
				]}
			/>
		{/if}
	</Dialog.Content>
</Dialog.Root>
