<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { Button } from "@zedensix/ui/button";
	import { toast } from "svelte-sonner";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import CopyButton from "#lib/components/copy/button.svelte";
	import DangerRow from "#lib/components/data/danger-row.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { mailRecordLabel } from "#lib/mail/dns-health.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast, toastError } from "#lib/ui/toast.js";

	const { data } = $props();

	let publishing = $state(false);
	let deleteDialogOpen = $state(false);
	let deleteForm: HTMLFormElement | undefined = $state();

	const allOk = $derived(data.checks.every((check) => check.state === "ok"));

	function handleRecheck() {
		return toast.promise(refreshAll(), {
			error: (err) => toastError(err, "Couldn't check the records."),
			loading: "Checking the records",
			success: "Records checked.",
		});
	}

	const STATES = {
		different: { label: "Wrong value", tone: "bad" },
		missing: { label: "Missing", tone: "bad" },
		ok: { label: "In place", tone: "ok" },
	} as const;
</script>

<div class="page">
	<PageHeader
		description={allOk
			? "Every DNS record is in place."
			: "Some DNS records are missing, so mail can bounce or land in spam."}
		title={data.domain.name}
	/>

	<PageSection
		description={allOk
			? undefined
			: data.managedBy
				? "Homerun can add these at your DNS provider. Changes can take a while to show up."
				: "Add these at your DNS provider. Changes can take a while to show up."}
		title="DNS records"
	>
		{#snippet action()}
			<div class="flex flex-wrap gap-2">
				<Button onclick={handleRecheck} variant="outline">Check again</Button>
				{#if data.managedBy}
					<form
						action="?/publish"
						method="POST"
						{@attach enhanced(
							enhanceToast({
								error: "Couldn't publish the records.",
								loading: "Publishing the records",
								onSettled: () => {
									publishing = false;
								},
								onStart: () => {
									publishing = true;
								},
								success: (result) =>
									Array.isArray(result?.lines)
										? result.lines.join(" · ")
										: "Records published.",
							}),
						)}
					>
						<Button disabled={publishing} type="submit"
							>{publishing ? "Adding" : "Add them for me"}</Button
						>
					</form>
				{/if}
			</div>
		{/snippet}
		<TableFrame label="DNS records">
			<thead>
				<tr>
					<th class="w-[16%]" scope="col">Record</th>
					<th class="w-[28%]" scope="col">Name</th>
					<th class="w-[38%]" scope="col">Value</th>
					<th class="w-[18%]" scope="col">Status</th>
				</tr>
			</thead>
			<tbody>
				{#each data.checks as check (`${check.record.type}-${check.record.name}`)}
					<tr class="[&>*]:align-top" data-row>
						<th scope="row" title={check.record.purpose}>
							<span class="text-text block font-semibold"
								>{mailRecordLabel(check.record)}</span
							>
							<span class="text-text-subtle block text-xs font-normal">
								{check.record.type}{check.record.priority === null
									? ""
									: `, priority ${check.record.priority}`}
							</span>
						</th>
						<td>
							<span class="flex items-start gap-1">
								<code class="font-mono text-xs wrap-anywhere"
									>{check.record.name}</code
								>
								<CopyButton value={check.record.name} />
							</span>
						</td>
						<td>
							{#if check.record.content}
								<span class="flex items-start gap-1">
									<code class="font-mono text-xs wrap-anywhere"
										>{check.record.content}</code
									>
									<CopyButton value={check.record.content} />
								</span>
							{:else}
								This server's public address
							{/if}
							{#if check.state !== "ok" && check.found.length > 0}
								<span class="text-text-subtle block text-xs wrap-anywhere">
									Found instead: {check.found.join(", ")}
								</span>
							{/if}
						</td>
						<td>
							<State
								label={STATES[check.state].label}
								tone={STATES[check.state].tone}
							/>
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
		<p class="text-text-muted">
			Also ask your hosting provider to point the server's reverse DNS (PTR) at
			the mail hostname and to open outgoing port 25. Many block it by default.
		</p>
	</PageSection>

	<PageSection title="Danger zone">
		<div>
			<DangerRow
				description="Its mailboxes, aliases and all their mail go too."
				title="Delete this domain"
			>
				<form
					action="?/delete"
					method="POST"
					bind:this={deleteForm}
					{@attach enhanced(
						enhanceToast({
							error: "Couldn't delete the domain.",
							loading: "Deleting the domain",
							success: "Domain deleted.",
						}),
					)}
				>
					<Button
						onclick={() => (deleteDialogOpen = true)}
						type="button"
						variant="destructive">Delete domain</Button
					>
				</form>
			</DangerRow>
		</div>
	</PageSection>
</div>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Delete domain"
	confirmPhrase={data.domain.name}
	description={`Delete ${data.domain.name}? Its mailboxes, their mail and its aliases are deleted. This can't be undone.`}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Delete mail domain"
/>
