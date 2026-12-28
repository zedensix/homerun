<script lang="ts">
	import { Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import { Label } from "@zedensix/ui/label";
	import { Textarea } from "@zedensix/ui/textarea";

	import Alert from "#lib/components/alert.svelte";
	import CheckBox from "#lib/components/check-box.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import CopyBox from "#lib/components/copy/box.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import State from "#lib/components/status/state.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();
	const repo = $derived(data.repository);

	let saving = $state(false);
	let deleteDialogOpen = $state(false);
	let deleteForm: HTMLFormElement | undefined = $state();
</script>

{#if form?.error}<Alert>{form.error}</Alert>{/if}

<form
	id="repository-settings"
	action="?/save"
	class="flex min-w-0 flex-col gap-10"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't save the settings.",
			loading: "Saving the settings",
			onSettled: () => {
				saving = false;
			},
			onStart: () => {
				saving = true;
			},
			success: "Settings saved.",
		}),
	)}
>
	<PageSection title="Sync">
		<div class="border-border flex flex-col gap-6 border-t">
			<CheckBox
				checked={repo.pipelinesEnabled}
				helperText="On every CI event with the webhook in place, every five minutes without it."
				id="pipelinesEnabled"
				label="Sync CI runs"
				name="pipelinesEnabled"
			/>
			<Field for="rates" label="Runner rates, dollars per minute">
				{#snippet hint()}
					One <span class="font-mono">label = rate</span> per line, matched on the
					start of a runner's label. Empty uses GitHub's prices on GitHub and nothing
					elsewhere. Saving works out every stored run's cost again.
				{/snippet}
				<Textarea
					class="font-mono"
					value={repo.pipelineRates ? data.defaultRates : ""}
					id="rates"
					name="rates"
					placeholder={data.defaultRates || "self-hosted = 0"}
					rows={4}
				/>
			</Field>
		</div>
	</PageSection>

	<PageSection
		class="gap-4"
		description="They show these runs, and their errors link to this source. A service links to one repository."
		title="Linked services"
	>
		{#if data.services.length === 0}
			<p class="text-text-muted">No service yet.</p>
		{:else}
			<ul
				class="border-border grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-x-14 border-t"
			>
				{#each data.services as svc (svc.id)}
					<li class="border-border border-b">
						<Label class="flex min-h-12 items-center gap-3 text-sm">
							<Checkbox
								checked={svc.linkedHere}
								name="serviceIds"
								value={svc.id}
							/>
							<span class="text-text min-w-0 flex-1 truncate font-semibold"
								>{svc.name}</span
							>
							{#if svc.linkedElsewhere}
								<span class="text-text-subtle shrink-0 text-xs font-normal"
									>Linked to another</span
								>
							{/if}
						</Label>
					</li>
				{/each}
			</ul>
		{/if}
	</PageSection>

	<div><SaveButton form="repository-settings" pending={saving} /></div>
</form>

<PageSection title="CI webhook">
	{#if data.webhook.registered}
		<State label="In place, every run syncs right away" tone="ok" />
	{:else}
		{#if data.webhook.error}<p class="text-warn">{data.webhook.error}</p>{/if}
		<p class="text-text-muted">
			Not in place, so runs are read every five minutes. Saving tries again, or
			add it on the provider yourself: workflow run and job events, sent as
			JSON.
		</p>
		<Fields>
			{#if data.webhook.url}
				<div class="flex min-w-0 flex-col gap-1.5">
					<p class="text-text font-semibold">Payload URL</p>
					<CopyBox label="webhook URL" value={data.webhook.url} />
				</div>
			{/if}
			<div class="flex min-w-0 flex-col gap-1.5">
				<p class="text-text font-semibold">Secret</p>
				<CopyBox label="webhook secret" value={data.webhook.secret} />
			</div>
		</Fields>
	{/if}
</PageSection>

<PageSection
	description="Deletes its stored runs and unlinks its services."
	title="Danger zone"
>
	<form action="?/delete" bind:this={deleteForm} method="POST">
		<Button
			onclick={() => {
				deleteDialogOpen = true;
			}}
			type="button"
			variant="destructive"
		>
			<Trash2 class="size-4" />
			Stop watching
		</Button>
	</form>
</PageSection>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Stop watching"
	confirmPhrase={repo.fullName}
	description={`Stop watching "${repo.fullName}"? Its stored runs are deleted.`}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Stop watching repository"
/>
