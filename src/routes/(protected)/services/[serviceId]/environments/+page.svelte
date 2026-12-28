<script lang="ts">
	import { resolve } from "$app/paths";
	import { Pencil, Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import StatusBadge from "#lib/components/status/badge.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import {
		deployEnvironment,
		environmentLabel,
	} from "#lib/deploy/release-channels.js";
	import { primaryHostname } from "#lib/service/domains.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { serviceState } from "#lib/ui/state.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import EnvironmentDialogs from "./environment-dialogs.svelte";

	const { data } = $props();
	const svc = $derived(data.service);
	const isGit = $derived(svc.buildSource === "git");
	const refLabel = $derived(isGit ? "Branch" : "Image tag");
	const ownRef = $derived(
		isGit ? (svc.gitRef ?? "main") : (svc.tag ?? "latest"),
	);

	onMount(() => title.set(`${data.serviceLabel} · Environments`));

	const hostnameOf = (
		row: Parameters<typeof primaryHostname>[0] & { dnsResolvable: boolean },
	) =>
		row.dnsResolvable
			? primaryHostname(row, data.stackSlug, data.serviceDomain)
			: null;

	const own = $derived(deployEnvironment(svc));
	const taken = $derived([
		own,
		...(own === "production" ? ["prod"] : []),
		...data.environments.map((entry) => entry.environmentName ?? ""),
		...(svc.channelsEnabled ? ["canary"] : []),
	]);

	const rows = $derived([
		{
			editable: false,
			hostname: hostnameOf(svc),
			id: svc.id,
			label: environmentLabel(deployEnvironment(svc)),
			note: svc.name,
			ref: ownRef,
			status: svc.currentStatus,
		},
		...(data.canary
			? [
					{
						editable: false,
						hostname: data.canary.hostname,
						id: data.canary.id,
						label: environmentLabel("canary"),
						note: data.canary.name,
						ref: data.canary.gitRef ?? "",
						status: data.canary.status,
					},
				]
			: []),
		...data.environments.map((entry) => ({
			editable: true,
			hostname: hostnameOf(entry),
			id: entry.id,
			label: environmentLabel(entry.environmentName ?? ""),
			note: entry.name,
			ref: entry.ref,
			status: entry.currentStatus,
		})),
		...data.previews.map((preview) => ({
			editable: false,
			hostname: preview.hostname,
			id: preview.id,
			label: `Preview #${preview.prNumber}`,
			note: preview.title ?? preview.name,
			ref: preview.branch ?? preview.tag ?? "",
			status: preview.status,
		})),
	]);
	type Row = (typeof rows)[number];

	let dialogs = $state<EnvironmentDialogs>();
	let deleteOpen = $state(false);
	let deleteTarget = $state<Row | null>(null);
	let deleteForm = $state<HTMLFormElement>();

	function serviceHref(serviceId: string): string {
		return resolve("/(protected)/services/[serviceId]", { serviceId });
	}

	function openEdit(id: string) {
		const entry = data.environments.find((candidate) => candidate.id === id);
		if (entry) {
			dialogs?.openEdit(entry);
		}
	}
</script>

{#snippet menu(row: Row)}
	{#if row.editable}
		<RowMenu label="Actions for {row.label}">
			<DropdownMenu.Item onSelect={() => openEdit(row.id)}>
				<Pencil class="size-4" />
				Edit
			</DropdownMenu.Item>
			<DropdownMenu.Item
				onSelect={() => {
					deleteTarget = row;
					deleteOpen = true;
				}}
				variant="destructive"
			>
				<Trash2 class="size-4" />
				Delete
			</DropdownMenu.Item>
		</RowMenu>
	{/if}
{/snippet}

<div class="flex flex-col gap-5">
	{#if !svc.previewParentId}
		<div class="flex flex-wrap items-center justify-between gap-3">
			<p class="text-text-muted">
				Copies of this service with their own {isGit ? "branch" : "image tag"},
				domain and variables.
			</p>
			<Button onclick={() => dialogs?.openCreate()}
				><Plus class="size-4" />New environment</Button
			>
		</div>
	{/if}

	<TableFrame class="max-md:hidden" label="Environments">
		<thead>
			<tr>
				<th class="w-[32%]" scope="col">Environment</th>
				<th class="w-[16%]" scope="col">Status</th>
				<th class="w-[18%]" scope="col">{refLabel}</th>
				<th class="w-[28%]" scope="col">Address</th>
				<th class="w-[6%]" scope="col"><span class="sr-only">Actions</span></th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row (row.id)}
				<tr class="[&>*]:h-15.25 [&>*]:py-2!" data-row>
					<th scope="row">
						<TableName
							detail={row.note}
							href={serviceHref(row.id)}
							name={row.label}
						/>
					</th>
					<td><StatusBadge status={row.status} /></td>
					<td class="wrap-anywhere">{row.ref}</td>
					<td class="wrap-anywhere">
						{#if row.hostname}
							<a
								class="hover:text-text hover:underline"
								href="{data.publicScheme}://{row.hostname}"
								rel="noopener noreferrer"
								target="_blank">{row.hostname}</a
							>
						{/if}
					</td>
					<td>{@render menu(row)}</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>

	<MobileList
		items={rows.map((row) => ({
			detail: [row.note, row.ref].filter(Boolean).join(", "),
			href: serviceHref(row.id),
			id: row.id,
			name: row.label,
			state: serviceState(row.status),
		}))}
	>
		{#snippet trailing(item)}
			{const row = $derived(rows.find((candidate) => candidate.id === item.id))}
			{#if row}{@render menu(row)}{/if}
		{/snippet}
	</MobileList>
</div>

<EnvironmentDialogs
	bind:this={dialogs}
	defaultRef={ownRef}
	presets={data.presets.filter((preset) => !taken.includes(preset))}
	{refLabel}
/>

<form
	bind:this={deleteForm}
	action="?/deleteEnvironment"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't delete the environment.",
			loading: "Deleting the environment",
			success: "Environment deleted.",
		}),
	)}
>
	<input name="environmentId" type="hidden" value={deleteTarget?.id ?? ""} />
</form>

<ConfirmDialog
	confirmLabel="Delete"
	description="Its container, domains and DNS records go too. This service and its other environments stay."
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete the {deleteTarget?.label ?? ''} environment?"
	bind:open={deleteOpen}
/>
