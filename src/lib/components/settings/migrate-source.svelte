<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import { Input } from "@zedensix/ui/input";
	import { Spinner } from "@zedensix/ui/spinner";

	import Alert from "#lib/components/alert.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import type {
		MigrationEntryKind,
		MigrationFormState,
	} from "#lib/migrate/common.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const {
		form,
		label: sourceLabel,
		tokenHelp,
		urlPlaceholder,
	}: {
		form: MigrationFormState;
		label: string;
		tokenHelp: string;
		urlPlaceholder: string;
	} = $props();

	let pending = $state<"import" | "preview" | null>(null);
	let picked = $state<Set<string>>(new Set());
	let preview = $state<NonNullable<MigrationFormState>["preview"] | null>(null);

	const entries = $derived(preview?.entries ?? []);
	const importable = $derived(entries.filter((entry) => !entry.blocked));
	const selectedIds = $derived(
		importable.filter((entry) => picked.has(entry.id)).map((entry) => entry.id),
	);

	$effect(() => {
		if (form?.preview) {
			preview = form.preview;
			picked = new Set(
				form.preview.entries
					.filter((entry) => !entry.blocked)
					.map((entry) => entry.id),
			);
		}
	});

	function toggle(id: string) {
		const next = new Set(picked);
		if (next.has(id)) {
			next.delete(id);
		} else {
			next.add(id);
		}
		picked = next;
	}

	function toggleAll() {
		picked =
			selectedIds.length === importable.length
				? new Set()
				: new Set(importable.map((entry) => entry.id));
	}

	const KINDS: Record<MigrationEntryKind, string> = {
		application: "Application",
		compose: "Compose stack",
		database: "Database",
	};

	const importedCount = $derived(
		(form?.result?.imported ?? []).reduce(
			(sum, item) => sum + item.services,
			0,
		),
	);
</script>

<div class="page">
	<PageHeader
		description="Copies its projects here as stacks. Nothing changes on the {sourceLabel} side, and nothing is deployed until you do it."
		title="Import from {sourceLabel}"
	/>

	{#if form?.result}
		<Alert
			title="Imported {importedCount} {importedCount === 1
				? 'service'
				: 'services'}"
			variant={form.result.skipped.length > 0 ? "warning" : "success"}
		>
			Deploy each one from its page when you're ready.
			{#if form.result.skipped.length > 0}
				<ul class="mt-2 list-disc pl-5">
					{#each form.result.skipped as skip (skip.name)}
						<li>{skip.name}: {skip.reason}</li>
					{/each}
				</ul>
			{/if}
			{#snippet actions()}
				<Button href={resolve("services")} variant="outline"
					>Go to services</Button
				>
			{/snippet}
		</Alert>
	{/if}

	<form
		action="?/preview"
		class="flex flex-col gap-7"
		method="POST"
		{@attach enhanced((input) => {
			const importing = input.action.search === "?/import";
			return enhanceToast({
				error: importing
					? "The import failed."
					: `Couldn't read that ${sourceLabel} instance.`,
				loading: importing
					? `Importing from ${sourceLabel}`
					: `Reading the ${sourceLabel} instance`,
				onSettled: () => {
					pending = null;
				},
				onStart: () => {
					pending = importing ? "import" : "preview";
				},
				onSuccess: () => {
					if (importing) {
						preview = null;
					}
				},
				success: importing ? "Import finished." : "Pick what to import below.",
			})(input);
		})}
	>
		<SettingsFields>
			<SettingsField for="baseUrl" label="{sourceLabel} address">
				<Input
					id="baseUrl"
					name="baseUrl"
					placeholder={urlPlaceholder}
					required
					type="url"
					value={form?.values?.baseUrl ?? ""}
				/>
			</SettingsField>
			<SettingsField for="token" hint={tokenHelp} label="API token">
				<Input
					id="token"
					autocomplete="off"
					name="token"
					required
					type="password"
				/>
			</SettingsField>
		</SettingsFields>
		{#if form?.error}
			<Alert title="Couldn't finish that">{form.error}</Alert>
		{/if}
		<div>
			<Button
				disabled={pending !== null}
				type="submit"
				variant={preview ? "outline" : "default"}
			>
				{#if pending === "preview"}<Spinner />{/if}
				{preview ? "Read again" : "Continue"}
			</Button>
		</div>

		{#if preview}
			{#each selectedIds as id (id)}
				<input name="ids" type="hidden" value={id} />
			{/each}
			<PageSection
				description="{importable.length} of {entries.length} can be imported."
				title="What to import"
			>
				{#snippet action()}
					{#if importable.length > 0}
						<Button onclick={toggleAll} type="button" variant="ghost">
							{selectedIds.length === importable.length
								? "Select none"
								: "Select all"}
						</Button>
					{/if}
				{/snippet}
				{#if entries.length === 0}
					<p class="text-text-muted">
						{sourceLabel} has no applications, compose stacks or databases.
					</p>
				{:else}
					<ul class="border-border divide-border divide-y border-y">
						{#each entries as entry (entry.id)}
							<li class="flex items-start gap-3 py-4">
								<Checkbox
									aria-label={`Import ${entry.name}`}
									checked={picked.has(entry.id)}
									class="mt-0.5"
									disabled={!!entry.blocked}
									onCheckedChange={() => toggle(entry.id)}
								/>
								<div class="flex min-w-0 flex-1 flex-col gap-0.5">
									<span class="text-text font-semibold wrap-anywhere"
										>{entry.name}</span
									>
									<span class="text-text-subtle text-xs wrap-anywhere"
										>{KINDS[entry.kind]} in {entry.projectName}, {entry.summary}</span
									>
									{#if entry.blocked}
										<span class="text-warn text-xs">{entry.blocked}</span>
									{:else}
										{#each entry.services as svc (svc.slug)}
											<span class="text-text-muted text-xs wrap-anywhere">
												{svc.slug}: port {svc.port},
												{svc.public ? "public" : "internal"}, {svc.envCount}
												{svc.envCount === 1 ? "variable" : "variables"},
												{svc.volumeCount}
												{svc.volumeCount === 1
													? "volume"
													: "volumes"}{svc.slugTaken
													? ". That name is taken, so it gets a numbered one"
													: ""}
											</span>
										{/each}
									{/if}
									{#each entry.warnings as warning, index (index)}
										<span class="text-warn text-xs">{warning}</span>
									{/each}
								</div>
							</li>
						{/each}
					</ul>
				{/if}
			</PageSection>
			<div>
				<Button
					disabled={pending !== null || selectedIds.length === 0}
					formaction="?/import"
					type="submit"
				>
					{#if pending === "import"}<Spinner />{/if}
					Import {selectedIds.length} selected
				</Button>
			</div>
		{/if}
	</form>
</div>
