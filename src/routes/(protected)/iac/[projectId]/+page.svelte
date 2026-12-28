<script lang="ts">
	import { resolve } from "$app/paths";
	import { Undo2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import CodeBlock from "#lib/components/code/block.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import ActionRow from "#lib/components/delivery/action-row.svelte";
	import ConfirmForm from "#lib/components/delivery/confirm-form.svelte";
	import Fact from "#lib/components/delivery/fact.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { IAC_TOOL_INFO } from "#lib/iac/tools.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { formatBytes, timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	const cli = $derived(IAC_TOOL_INFO[data.project.tool].cli);
	const credentialsHref = $derived(
		resolve("/(protected)/iac/[projectId]/credentials", {
			projectId: data.project.id,
		}),
	);

	let rollback = $state<ReturnType<typeof ConfirmForm>>();
	let unlockOpen = $state(false);
	let unlockForm = $state<HTMLFormElement | null>(null);
</script>

{#if data.lock}
	<PageSection class="gap-2" title="Lock">
		<form
			action="?/forceUnlock"
			method="POST"
			bind:this={unlockForm}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't unlock the state.",
					loading: "Unlocking the state",
					success: "State unlocked.",
				}),
			)}
		>
			<ActionRow
				description={`Taken ${timeAgo(data.lock.createdAt)}${data.lock.userName ? ` by ${data.lock.userName}` : ""}. Nothing else can write until it's released.`}
				title="A run holds the lock"
			>
				<Button
					onclick={() => (unlockOpen = true)}
					type="button"
					variant="outline"
				>
					Force unlock
				</Button>
			</ActionRow>
		</form>
		{#if data.lock.info}
			<pre
				class="text-text-muted overflow-x-auto pt-2 font-mono text-[0.8125rem]">{JSON.stringify(
					data.lock.info,
					null,
					2,
				)}</pre>
		{/if}
	</PageSection>
{/if}

{#if data.backend}
	<PageSection class="gap-2" title="Versions">
		{#if data.history.length === 0}
			<p class="text-text-muted">
				Nothing written yet. Run <code>{cli} init</code> and apply with the backend
				below.
			</p>
		{:else}
			<TableFrame label="State versions" minWidth="28rem">
				<thead>
					<tr>
						<th class="w-[34%]" scope="col">Version</th>
						<th class="w-[22%]" scope="col">Written</th>
						<th class="w-[22%]" scope="col">By</th>
						<th class="w-[14%]" scope="col">Size</th>
						<th class="w-[8%]" scope="col"
							><span class="sr-only">Actions</span></th
						>
					</tr>
				</thead>
				<tbody>
					{#each data.history as version, index (version.id)}
						<tr data-row>
							<th scope="row">
								<TableName
									detail={index === 0
										? "Current"
										: version.rollbackOfId
											? "Written by a rollback"
											: undefined}
									href={resolve(
										"/(protected)/iac/[projectId]/versions/[versionId]",
										{ projectId: data.project.id, versionId: version.id },
									)}
									name="Serial {version.serial}"
								/>
							</th>
							<td title={new Date(version.createdAt).toLocaleString()}>
								{timeAgo(version.createdAt)}
							</td>
							<td>{version.userName ?? ""}</td>
							<td>{formatBytes(version.sizeBytes)}</td>
							<td class="text-right!">
								{#if index > 0}
									<RowMenu label="Actions for serial {version.serial}">
										<DropdownMenu.Item
											onSelect={() =>
												rollback?.ask(version.id, String(version.serial))}
										>
											<Undo2 class="size-4" />
											Roll back to this
										</DropdownMenu.Item>
									</RowMenu>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</TableFrame>
		{/if}
	</PageSection>

	<PageSection description={backendIntro} title="Backend block">
		<CodeBlock
			class="bg-side!"
			code={data.backend.code}
			html={data.backend.html}
			label="backend block"
		/>
	</PageSection>
{:else if data.store}
	<PageSection description={pulumiIntro} title="Pulumi backend">
		{#if data.pulumi}
			<CodeBlock
				class="bg-side!"
				code={data.pulumi.code}
				html={data.pulumi.html}
				label="pulumi login"
			/>
		{/if}
		<dl>
			<Fact label="Endpoint">
				<span class="font-mono text-[0.8125rem]">{data.store.endpoint}</span>
			</Fact>
			<Fact label="Region">{data.store.region}</Fact>
		</dl>
		{#if data.store.kind === "garage" && !data.store.endpoint.startsWith("https://")}
			<p class="text-text-subtle text-xs">
				Only containers on Homerun's network reach this address. Publish the
				built-in store to use it from elsewhere.
			</p>
		{/if}
	</PageSection>
{/if}

{#snippet credentialsLink()}
	<a class="text-accent font-semibold hover:underline" href={credentialsHref}
		>Credentials</a
	>
{/snippet}

{#snippet backendIntro()}
	Paste it into your configuration; generated files already have it. Export an
	API key from {@render credentialsLink()} as <code>TF_HTTP_PASSWORD</code>,
	then run <code>{cli} init</code>.
{/snippet}

{#snippet pulumiIntro()}
	Pulumi reads and writes the bucket itself, history and locks included. Set
	<code>AWS_ACCESS_KEY_ID</code> and <code>AWS_SECRET_ACCESS_KEY</code> from a
	bucket key under {@render credentialsLink()}, with path-style addressing.
{/snippet}

<ConfirmForm
	bind:this={rollback}
	action="?/rollback"
	confirmLabel="Roll back"
	description={() =>
		"Writes this version back as the newest state, with a new serial. The versions after it stay."}
	error="Couldn't roll back."
	field="versionId"
	loading={(name) => `Rolling back to serial ${name}`}
	success="Rolled back."
	title={(name) => `Roll back to serial ${name}?`}
/>

<ConfirmDialog
	bind:open={unlockOpen}
	confirmLabel="Force unlock"
	description="Only do this when the run that took the lock is gone. If it's still running, the next write can overwrite its work."
	onConfirm={() => unlockForm?.requestSubmit()}
	title="Force-unlock the state?"
/>
