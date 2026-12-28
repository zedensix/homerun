<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Globe, RotateCw, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { tick } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import MobileList from "#lib/components/operations/mobile-list.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import StatusBadge from "#lib/components/status/badge.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { ContainerStatus } from "#lib/types.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { serviceState } from "#lib/ui/state.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Preview {
		branch: string | null;
		gitRef: string | null;
		hostnames: string[];
		id: string;
		name: string;
		prNumber: number;
		status: ContainerStatus;
		tag: string | null;
		title: string | null;
	}

	interface Props {
		/** Whether Homerun can list the repository's pull requests itself. */
		canDeployOpen: boolean;
		git: boolean;
		previews: Preview[];
		publicScheme: string;
	}

	const { canDeployOpen, git, previews, publicScheme }: Props = $props();

	let deployingOpen = $state(false);
	let pending = $state(false);
	let target = $state<Preview | null>(null);
	let deleteOpen = $state(false);
	let deleteForm = $state<HTMLFormElement>();
	let redeployForm = $state<HTMLFormElement>();

	const name = (preview: Preview) =>
		`#${preview.prNumber} ${preview.title ?? preview.name}`;
	const detail = (preview: Preview) =>
		[preview.branch ?? preview.gitRef, preview.tag].filter(Boolean).join(", ");

	function serviceHref(serviceId: string): string {
		return resolve("/(protected)/services/[serviceId]", { serviceId });
	}

	async function redeploy(preview: Preview) {
		target = preview;
		await tick();
		redeployForm?.requestSubmit();
	}

	const track = {
		onSettled: () => {
			pending = false;
		},
		onStart: () => {
			pending = true;
		},
	};
</script>

{#snippet menu(preview: Preview)}
	<RowMenu disabled={pending} label="Actions for #{preview.prNumber}">
		<DropdownMenu.Item onSelect={() => redeploy(preview)}>
			<RotateCw class="size-4" />
			Redeploy
		</DropdownMenu.Item>
		<DropdownMenu.Item
			onSelect={() =>
				goto(
					resolve("/(protected)/services/[serviceId]/networking", {
						serviceId: preview.id,
					}),
				)}
		>
			<Globe class="size-4" />
			Domains
		</DropdownMenu.Item>
		<DropdownMenu.Item
			onSelect={() => {
				target = preview;
				deleteOpen = true;
			}}
			variant="destructive"
		>
			<Trash2 class="size-4" />
			Delete
		</DropdownMenu.Item>
	</RowMenu>
{/snippet}

<PageSection title="Open previews">
	{#snippet action()}
		{#if canDeployOpen}
			<form
				action="?/deployOpen"
				method="POST"
				{@attach enhanced(
					enhanceToast({
						error: "Couldn't deploy the open pull requests.",
						loading: "Looking for open pull requests",
						onSettled: () => {
							deployingOpen = false;
						},
						onStart: () => {
							deployingOpen = true;
						},
						success: (result) => {
							const { deployed = 0, skipped = 0 } =
								(result as
									{ deployed?: number; skipped?: number } | undefined) ?? {};
							const queued =
								deployed === 0
									? "No new preview to deploy."
									: `${deployed} preview${deployed === 1 ? "" : "s"} queued.`;
							return skipped > 0
								? `${queued} ${skipped} pull request${skipped === 1 ? "" : "s"} skipped (already up to date, from a fork, or filtered out).`
								: queued;
						},
					}),
				)}
			>
				<Button disabled={deployingOpen} type="submit" variant="outline"
					>Deploy open pull requests</Button
				>
			</form>
		{/if}
	{/snippet}

	{#if previews.length === 0}
		<p class="text-text-muted">No open pull request has one yet.</p>
	{:else}
		<TableFrame class="max-md:hidden" label="Open previews, newest first">
			<thead>
				<tr>
					<th class="w-[42%]" scope="col">Pull request</th>
					<th class="w-[16%]" scope="col">Status</th>
					<th class="w-[36%]" scope="col">Address</th>
					<th class="w-[6%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each previews as preview (preview.id)}
					<tr class="[&>*]:py-2.5!" data-row>
						<th scope="row">
							<TableName
								detail={detail(preview)}
								href={serviceHref(preview.id)}
								name={name(preview)}
							/>
						</th>
						<td><StatusBadge status={preview.status} /></td>
						<td class="wrap-anywhere">
							{#each preview.hostnames as hostname (hostname)}
								<a
									class="hover:text-text block w-fit hover:underline"
									href="{publicScheme}://{hostname}"
									rel="noopener noreferrer"
									target="_blank">{hostname}</a
								>
							{/each}
						</td>
						<td>{@render menu(preview)}</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
		<MobileList
			items={previews.map((preview) => ({
				detail: detail(preview),
				href: serviceHref(preview.id),
				id: preview.id,
				name: name(preview),
				state: serviceState(preview.status),
			}))}
		>
			{#snippet trailing(item)}
				{const preview = $derived(
					previews.find((candidate) => candidate.id === item.id),
				)}
				{#if preview}{@render menu(preview)}{/if}
			{/snippet}
		</MobileList>
	{/if}
</PageSection>

<form
	bind:this={redeployForm}
	action="?/redeploy"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			...track,
			error: "Couldn't redeploy the preview.",
			loading: "Redeploying the preview",
			success: "Redeploy queued.",
		}),
	)}
>
	<input name="previewId" type="hidden" value={target?.id ?? ""} />
</form>
<form
	bind:this={deleteForm}
	action="?/delete"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			...track,
			error: "Couldn't delete the preview.",
			loading: "Deleting the preview",
			success: "Preview deleted.",
		}),
	)}
>
	<input name="previewId" type="hidden" value={target?.id ?? ""} />
</form>

<ConfirmDialog
	confirmLabel="Delete"
	description="Its container, domains and DNS records go too. The next push to the pull request creates it again{git
		? ''
		: ' when your CI deploys it'}."
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete preview #{target?.prNumber ?? ''}?"
	bind:open={deleteOpen}
/>
