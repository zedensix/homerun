<script lang="ts">
	import { resolve } from "$app/paths";
	import { Trash2 } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { tick } from "svelte";

	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { upcomingLabel } from "#lib/operations/time.js";
	import type { CrowdsecDecision } from "#lib/services/crowdsec.service.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const {
		canWrite,
		decisions,
		label,
	}: {
		canWrite: boolean;
		decisions: CrowdsecDecision[];
		label: string;
	} = $props();

	let form = $state<HTMLFormElement | null>(null);
	let target = $state<CrowdsecDecision | null>(null);

	async function remove(decision: CrowdsecDecision) {
		target = decision;
		await tick();
		form?.requestSubmit();
	}

	function who(decision: CrowdsecDecision): string | null {
		return (
			[decision.country, decision.asName].filter(Boolean).join(", ") || null
		);
	}

	function reason(decision: CrowdsecDecision): string {
		return decision.type === "ban"
			? decision.scenario
			: `${decision.scenario} (${decision.type})`;
	}
</script>

{#snippet menu(decision: CrowdsecDecision)}
	<RowMenu label="Actions for {decision.value}">
		<DropdownMenu.Item onSelect={() => remove(decision)} variant="destructive">
			<Trash2 class="size-4" />
			Delete
		</DropdownMenu.Item>
	</RowMenu>
{/snippet}

<TableFrame class="max-md:hidden" {label}>
	<thead>
		<tr>
			<th class="w-[32%]" scope="col">Address</th>
			<th class="w-[34%]" scope="col">Reason</th>
			<th class="w-[14%]" scope="col">From</th>
			<th class="w-[14%]" scope="col">Until</th>
			<th class="w-[6%]" scope="col"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each decisions as decision (decision.id)}
			<tr class="*:py-2.5!" data-row>
				<th scope="row">
					<TableName detail={who(decision)} name={decision.value} />
				</th>
				<td class="wrap-anywhere">{reason(decision)}</td>
				<td>{decision.fromHomerun ? "Homerun" : decision.origin}</td>
				<td
					class="whitespace-nowrap"
					title={new Date(decision.expiresAt).toLocaleString()}
					>{upcomingLabel(new Date(decision.expiresAt))}</td
				>
				<td class="text-right"
					>{#if canWrite}{@render menu(decision)}{/if}</td
				>
			</tr>
		{/each}
	</tbody>
</TableFrame>

{#snippet mobileMenu(item: { id: string })}
	{const decision = $derived(
		decisions.find((candidate) => String(candidate.id) === item.id),
	)}
	{#if decision}{@render menu(decision)}{/if}
{/snippet}

<MobileList
	items={decisions.map((decision) => ({
		detail: reason(decision),
		id: String(decision.id),
		name: decision.value,
		note: upcomingLabel(new Date(decision.expiresAt)),
	}))}
	trailing={canWrite ? mobileMenu : undefined}
/>

<form
	bind:this={form}
	action="{resolve('/(protected)/monitoring/crowdsec')}?/deleteDecision"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't delete that decision.",
			loading: `Deleting the decision on ${target?.value}`,
			success: `Decision on ${target?.value} deleted.`,
		}),
	)}
>
	<input name="id" type="hidden" value={target?.id ?? ""} />
</form>
