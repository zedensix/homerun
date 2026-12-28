<script lang="ts">
	import { resolve } from "$app/paths";
	import { Globe, ListChecks } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import EmptyState from "#lib/components/empty-state.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { type MailDnsHealth, mailDnsProblem } from "#lib/mail/dns-health.js";

	const { data } = $props();

	/** What's wrong with a domain's DNS, null when nothing is or it couldn't be checked. */
	function problemOf(healths: MailDnsHealth[] | null, id: string) {
		const health = healths?.find((candidate) => candidate.id === id);
		return health ? mailDnsProblem(health) : null;
	}
</script>

{#snippet menu(name: string, href: string)}
	<RowMenu label="Actions for {name}">
		<DropdownMenu.Item>
			{#snippet child({ props })}
				<a {...props} {href}><ListChecks class="size-4" />DNS records</a>
			{/snippet}
		</DropdownMenu.Item>
	</RowMenu>
{/snippet}

{#if data.domains.length === 0}
	<EmptyState
		icon={Globe}
		subtitle="Add the domain you want addresses on."
		title="No mail domains yet"
	/>
{:else}
	<TableFrame label="Mail domains">
		<thead>
			<tr>
				<th class="w-[30%]" scope="col">Domain</th>
				<th class="w-[26%]" scope="col">DNS</th>
				<th class="w-[16%]" scope="col">Mailboxes</th>
				<th class="w-[14%]" scope="col">Aliases</th>
				<th class="w-[14%]" scope="col"><span class="sr-only">Actions</span></th
				>
			</tr>
		</thead>
		<tbody>
			{#each data.domains as domain (domain.id)}
				{const href = $derived(
					resolve("/(protected)/mail/domains/[domainId]", {
						domainId: domain.id,
					}),
				)}
				<tr data-row>
					<th scope="row"><TableName {href} name={domain.name} /></th>
					<td>
						{#await data.mailDns}
							<span class="text-text-subtle">Checking</span>
						{:then healths}
							{const problem = $derived(problemOf(healths, domain.id))}
							{#if healths === null}
								<State label="Unknown" tone="off" />
							{:else}
								<State
									label={problem ?? "All set"}
									tone={problem ? "bad" : "ok"}
								/>
							{/if}
						{/await}
					</td>
					<td>{domain.mailboxes}</td>
					<td>{domain.aliases}</td>
					<td>
						{#await data.mailDns}
							{@render menu(domain.name, href)}
						{:then healths}
							{#if problemOf(healths, domain.id)}
								<div class="flex justify-end">
									<Button class="relative z-10" {href} variant="outline"
										>Fix DNS</Button
									>
								</div>
							{:else}
								{@render menu(domain.name, href)}
							{/if}
						{/await}
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>
{/if}
