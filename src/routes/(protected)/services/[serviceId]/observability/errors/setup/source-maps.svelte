<script lang="ts">
	import { Trash2 } from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import CommandStrip from "#lib/components/command-strip.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { SourceMapRelease } from "#lib/dto/error/source-map-dto.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatBytes, timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		action: string;
		releases: SourceMapRelease[];
		serviceId: string;
	}

	const { action, releases, serviceId }: Props = $props();

	let deleting = $state<string | null>(null);
	let confirming = $state(false);
	let deleteForm = $state<HTMLFormElement>();
</script>

<PageSection
	description="Show your own code instead of minified browser code. The last 10 releases are kept."
	title="Source maps"
>
	{#if releases.length > 0}
		<TableFrame label="Uploaded source maps" minWidth="32rem">
			<thead>
				<tr>
					<th class="w-[46%]" scope="col">Release</th>
					<th class="w-[16%]" scope="col">Files</th>
					<th class="w-[16%]" scope="col">Size</th>
					<th class="w-[16%]" scope="col">Uploaded</th>
					<th class="w-[6%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each releases as release (release.release)}
					<tr class="[&>*]:py-1.5!">
						<th scope="row"><TableName name={release.release} /></th>
						<td class="tabular-nums">{release.files}</td>
						<td class="whitespace-nowrap">{formatBytes(release.sizeBytes)}</td>
						<td class="whitespace-nowrap">{timeAgo(release.uploadedAt)}</td>
						<td>
							<RowMenu label="Actions for {release.release}">
								<DropdownMenu.Item
									onSelect={() => {
										deleting = release.release;
										confirming = true;
									}}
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
	{/if}
	<div class="flex flex-col gap-2">
		<CommandStrip
			label="Upload"
			value="homerun services sourcemaps upload {serviceId} ./build --release <release>"
		/>
		<p class="text-text-subtle text-xs">
			The release is what the app reports as SENTRY_RELEASE: the commit SHA for
			a service built from git.
		</p>
	</div>
</PageSection>

<form
	bind:this={deleteForm}
	{action}
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't delete the source maps.",
			loading: "Deleting the source maps",
			success: "Source maps deleted.",
		}),
	)}
>
	<input name="release" type="hidden" value={deleting ?? ""} />
</form>

<ConfirmDialog
	confirmLabel="Delete maps"
	description="Later errors of this release show minified code again. Errors already here keep theirs."
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete the source maps of {deleting ?? 'this release'}?"
	bind:open={confirming}
/>
