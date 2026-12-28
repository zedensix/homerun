<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { Copy, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";
	import { toast } from "svelte-sonner";

	import CommandStrip from "#lib/components/command-strip.svelte";
	import ActionRow from "#lib/components/delivery/action-row.svelte";
	import ConfirmForm from "#lib/components/delivery/confirm-form.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { title } from "#lib/store/title.js";
	import { toastError } from "#lib/ui/toast.js";

	const { data } = $props();
	const repo = $derived(data.repository);
	const host = $derived(
		data.status.pushEndpoint ?? data.status.internalEndpoint,
	);

	onMount(() => title.set(data.repository.repository));

	let deleteRepository = $state<ReturnType<typeof ConfirmForm>>();
	let deleteTag = $state<ReturnType<typeof ConfirmForm>>();

	function copy(value: string, what: string) {
		return toast.promise(navigator.clipboard.writeText(value), {
			error: (error) => toastError(error, "Couldn't copy it."),
			loading: "Copying",
			success: `${what} copied.`,
		});
	}
</script>

<div class="page">
	<PageHeader description={usedBy} title={repo.repository} />

	<CommandStrip
		label="Pull it"
		value="docker pull {host}/{repo.repository}:{repo.tags[0]?.tag ?? 'latest'}"
	/>

	<TableFrame label="Tags" minWidth="22rem">
		<thead>
			<tr>
				<th class="w-[44%]" scope="col">Tag</th>
				<th class="w-[44%]" scope="col">Digest</th>
				<th class="w-[12%]" scope="col"><span class="sr-only">Actions</span></th
				>
			</tr>
		</thead>
		<tbody>
			{#each repo.tags as tag (tag.tag)}
				<tr data-row>
					<th scope="row">
						<span class="text-text font-semibold wrap-anywhere">{tag.tag}</span>
					</th>
					<td>
						<span class="font-mono text-[0.8125rem]" title={tag.digest}
							>{tag.digest?.slice(0, 19)}</span
						>
					</td>
					<td class="text-right!">
						<RowMenu label="Actions for {tag.tag}">
							<DropdownMenu.Item
								onSelect={() =>
									copy(`${host}/${repo.repository}:${tag.tag}`, "Reference")}
							>
								<Copy class="size-4" />
								Copy reference
							</DropdownMenu.Item>
							{#if tag.digest}
								<DropdownMenu.Item
									onSelect={() => copy(tag.digest ?? "", "Digest")}
								>
									<Copy class="size-4" />
									Copy digest
								</DropdownMenu.Item>
							{/if}
							<DropdownMenu.Item
								onSelect={() => deleteTag?.ask(tag.tag, tag.tag)}
								variant="destructive"
							>
								<Trash2 class="size-4" />
								Delete
							</DropdownMenu.Item>
						</RowMenu>
					</td>
				</tr>
			{/each}
		</tbody>
	</TableFrame>

	<PageSection id="delete" class="gap-2" title="Danger zone">
		<ActionRow
			description="Every tag in it goes. A service already running one keeps running, but nothing can pull it again until it's pushed back."
			title="Delete this image"
		>
			<Button
				onclick={() => deleteRepository?.ask(repo.repository, repo.repository)}
				variant="destructive"
			>
				Delete
			</Button>
		</ActionRow>
	</PageSection>
</div>

{#snippet usedBy()}
	{#if repo.usedBy.length > 0}
		Used by
		{#each repo.usedBy as svc, i (svc.id)}
			{i > 0 ? ", " : ""}<a
				class="text-accent font-semibold hover:underline"
				href={resolve("/(protected)/services/[serviceId]", {
					serviceId: svc.id,
				})}>{svc.name}</a
			>
		{/each}
	{:else}
		No service uses it.
	{/if}
{/snippet}

<ConfirmForm
	bind:this={deleteRepository}
	action="?/deleteRepository"
	confirmLabel="Delete"
	description={() =>
		"Deletes every tag in it. A service already running one of these images keeps running, but nothing can pull it again until it's pushed back."}
	error="Couldn't delete that image."
	field="repository"
	loading={(name) => `Deleting ${name}`}
	onSuccess={() => goto(resolve("registry"))}
	success="Image deleted."
	title={(name) => `Delete ${name}?`}
/>
<ConfirmForm
	bind:this={deleteTag}
	action="?/deleteTag"
	confirmLabel="Delete"
	description={() =>
		"Any other tag pointing at the same image goes with it. The space is freed once you run Free deleted space."}
	error="Couldn't delete that tag."
	field="tag"
	loading={(name) => `Deleting ${name}`}
	success="Tag deleted."
	title={(name) => `Delete ${repo.repository}:${name}?`}
/>
