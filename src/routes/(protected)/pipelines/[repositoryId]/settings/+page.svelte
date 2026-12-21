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
	import { labelClass } from "#lib/components/form-styles.js";
	import SaveButton from "#lib/components/save-button.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();
	const repo = $derived(data.repository);

	let saving = $state(false);
	let deleteDialogOpen = $state(false);
	let deleteForm: HTMLFormElement | undefined = $state();
</script>

<div class="space-y-6">
	{#if form?.error}
		<Alert>{form.error}</Alert>
	{/if}

	<form
		id="repository-settings"
		action="?/save"
		class="space-y-6"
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
		<section class="panel space-y-4 rounded-md p-5">
			<CheckBox
				checked={repo.pipelinesEnabled}
				helperText="Reads its runs with the connection of whoever added it: on every CI event its webhook delivers, and every five minutes without one. Sync now works either way."
				id="pipelinesEnabled"
				label="Sync CI runs"
				name="pipelinesEnabled"
			/>
			<div>
				<label class={labelClass} for="rates"
					>Runner rates, dollars per minute</label
				>
				<Textarea
					class="font-mono"
					value={repo.pipelineRates ? data.defaultRates : ""}
					id="rates"
					name="rates"
					placeholder={data.defaultRates || "self-hosted = 0"}
					rows={4}
				/>
				<p class="text-text-subtle mt-1.5 text-xs">
					One <span class="font-mono">label = rate</span> per line. A job costs its
					minutes, rounded up, times the rate of the first line whose label starts
					one of its runner labels; no match costs nothing. Leave it empty for the
					defaults: GitHub's hosted runner prices on GitHub, nothing elsewhere. Saving
					re-costs every stored run.
				</p>
			</div>
		</section>

		<section class="panel rounded-md p-5">
			<h2 class={labelClass}>Linked services</h2>
			<p class="text-text-subtle mb-3 text-xs">
				A linked service shows this repository's runs under its Observability →
				Pipelines, files its CI traces, and links its errors' stack frames to
				this repository's source, whether it's built from it or runs an image. A
				service links to one repository; ticking it here moves it.
			</p>
			{#if data.services.length === 0}
				<p class="text-text-muted text-sm">No service yet.</p>
			{:else}
				<div class="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
					{#each data.services as svc (svc.id)}
						<Label
							class="has-aria-checked:border-accent has-aria-checked:bg-accent-light flex items-start gap-3 rounded-md border p-3 hover:bg-muted/50"
						>
							<Checkbox
								checked={svc.linkedHere}
								name="serviceIds"
								value={svc.id}
							/>
							<span class="grid min-w-0 gap-1 font-normal">
								<span class="truncate text-sm leading-none font-medium"
									>{svc.name}</span
								>
								{#if svc.linkedElsewhere}
									<span class="text-text-subtle text-xs"
										>Linked to another repository</span
									>
								{/if}
							</span>
						</Label>
					{/each}
				</div>
			{/if}
		</section>

		<div class="flex justify-end">
			<SaveButton form="repository-settings" pending={saving} />
		</div>
	</form>

	<section class="panel space-y-3 rounded-md p-5">
		<h2 class={labelClass}>CI webhook</h2>
		{#if data.webhook.registered}
			<p class="text-sm text-emerald-600">
				Webhook registered: every workflow run and job syncs this repository
				right away. It's still read once an hour in case a delivery is lost.
			</p>
		{:else}
			{#if data.webhook.error}
				<p class="text-xs text-amber-600">{data.webhook.error}</p>
			{/if}
			<p class="text-text-muted text-xs">
				Until a webhook is in place, Homerun reads the runs every five minutes.
				Saving the settings tries registering it again, or add it in the
				repository's settings with this URL and secret, sending workflow run and
				workflow job events (GitLab: pipeline and job events) as JSON. GitLab
				calls the secret a "secret token".
			</p>
			{#if data.webhook.url}
				<div>
					<p class={labelClass}>Payload URL</p>
					<CopyBox label="webhook URL" value={data.webhook.url} />
				</div>
			{/if}
			<div>
				<p class={labelClass}>Secret</p>
				<CopyBox label="webhook secret" value={data.webhook.secret} />
			</div>
		{/if}
	</section>

	<section class="rounded-md border border-red-200 p-5 dark:border-red-900/40">
		<h2 class="eyebrow text-red-500">Danger zone</h2>
		<p class="text-text-muted mt-1 text-sm">
			Stop watching this repository: its stored runs are deleted and its
			services unlinked. Traces already exported stay until they expire.
		</p>
		<form action="?/delete" bind:this={deleteForm} class="mt-3" method="POST">
			<Button
				class="border-red-200 bg-red-600/10 text-red-600 dark:border-red-600"
				onclick={() => {
					deleteDialogOpen = true;
				}}
				type="button"
				variant="outline"
			>
				<Trash2 class="size-4" />
				Stop watching
			</Button>
		</form>
	</section>
</div>

<ConfirmDialog
	bind:open={deleteDialogOpen}
	confirmLabel="Stop watching"
	confirmPhrase={repo.fullName}
	description={`Stop watching "${repo.fullName}"? Its stored runs are deleted.`}
	onConfirm={() => deleteForm?.requestSubmit()}
	title="Stop watching repository"
/>
