<script lang="ts">
	import { resolve } from "$app/paths";
	import { Plus, Trash2 } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Checkbox } from "@zedensix/ui/checkbox";
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";
	import { Spinner } from "@zedensix/ui/spinner";
	import { Textarea } from "@zedensix/ui/textarea";
	import { onMount, untrack } from "svelte";

	import Field from "#lib/components/delivery/field.svelte";
	import EnvPasteButton from "#lib/components/env/paste-button.svelte";
	import Mark from "#lib/components/mark.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import PublishedPortsFields from "#lib/components/published-ports-fields.svelte";
	import RuntimeFields from "#lib/components/runtime-fields.svelte";
	import { mergeEnvRows, type ParsedEnvVar } from "#lib/service/env-parse.js";
	import { title } from "#lib/store/title.js";
	import { TEMPLATE_CATEGORIES } from "#lib/template/categories.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("New template"));

	const values = $derived(form?.values as Record<string, string> | undefined);
	const errors = $derived(form?.errors as Record<string, string[]> | undefined);

	const categoryOptions = [
		{ label: "None", value: "" },
		...TEMPLATE_CATEGORIES,
	];
	let category = $derived(values?.category ?? "");
	const categoryLabel = $derived(
		categoryOptions.find((c) => c.value === category)?.label ?? "None",
	);

	let submitting = $state(false);

	interface EnvRow {
		key: string;
		value: string;
	}
	let envRows = $state<EnvRow[]>([{ key: "", value: "" }]);

	function addEnvRow() {
		envRows.push({ key: "", value: "" });
	}

	function removeEnvRow(i: number) {
		envRows.splice(i, 1);
		if (envRows.length === 0) {
			envRows.push({ key: "", value: "" });
		}
	}

	function importEnvRows(imported: ParsedEnvVar[]) {
		envRows = mergeEnvRows(envRows, imported, (row) => row);
	}

	let linkEnabled = $state<Record<string, boolean>>(
		untrack(() =>
			Object.fromEntries(data.linkableTemplates.map((t) => [t.id, false])),
		),
	);
	let linkSearch = $state("");
	/** Whether a template is listed: it matches the search, or is already picked. */
	function linkShown(tmpl: { id: string; name: string }): boolean {
		return (
			(linkEnabled[tmpl.id] ?? false) ||
			tmpl.name.toLowerCase().includes(linkSearch.trim().toLowerCase())
		);
	}
	let linkAliases = $state<Record<string, string>>({});

	function slugify(value: string): string {
		return value
			.toLowerCase()
			.trim()
			.replace(/[^a-z0-9-]+/g, "-")
			.replace(/-+/g, "-")
			.replace(/^-|-$/g, "");
	}
</script>

<div class="page">
	<PageHeader
		description="Settings you can deploy again with one click."
		title="New template"
	/>

	<form
		action="?/create"
		class="section-card flex flex-col gap-7"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Creating the template",
				onSettled: () => {
					submitting = false;
				},
				onStart: () => {
					submitting = true;
				},
				success: "Template created.",
			}),
		)}
	>
		<div
			class="grid grid-cols-[repeat(auto-fit,minmax(min(20rem,100%),1fr))] gap-6"
		>
			<Field error={errors?.name?.[0]} for="name" label="Name">
				<Input
					id="name"
					name="name"
					placeholder="My app"
					required
					type="text"
					value={values?.name ?? ""}
				/>
			</Field>
			<Field error={errors?.image?.[0]} for="image" label="Image">
				<Input
					class="font-mono text-[0.8125rem]"
					id="image"
					name="image"
					placeholder="ghcr.io/acme/api"
					required
					type="text"
					value={values?.image ?? ""}
				/>
			</Field>
			<Field for="tag" label="Tag">
				<Input
					class="font-mono text-[0.8125rem]"
					id="tag"
					name="tag"
					placeholder="latest"
					type="text"
					value={values?.tag ?? "latest"}
				/>
			</Field>
			<Field
				error={errors?.containerPort?.[0]}
				for="containerPort"
				label="Port"
				hint="The one the app listens on."
			>
				<Input
					id="containerPort"
					max="65535"
					min="1"
					name="containerPort"
					placeholder="3000"
					required
					type="number"
					value={values?.containerPort ?? ""}
				/>
			</Field>
			<Field for="category" label="Category" optional>
				<Select.Root name="category" type="single" bind:value={category}>
					<Select.Trigger class="w-full" id="category">
						{categoryLabel}
					</Select.Trigger>
					<Select.Content>
						{#each categoryOptions as opt (opt.value)}
							<Select.Item label={opt.label} value={opt.value} />
						{/each}
					</Select.Content>
				</Select.Root>
			</Field>
			<Field
				for="tags"
				hint="Extra words to find it by, separated by commas."
				label="Tags"
				optional
			>
				<Input
					id="tags"
					name="tags"
					placeholder="sql, storage"
					type="text"
					value={values?.tags ?? ""}
				/>
			</Field>
			<Field
				class="col-span-full"
				for="description"
				label="Description"
				optional
			>
				<Textarea
					class="resize-none"
					id="description"
					name="description"
					rows={2}
					value={values?.description ?? ""}
				/>
			</Field>
		</div>

		<PageSection title="Environment variables">
			<div class="flex flex-col gap-2.5">
				{#each envRows as row, i}
					<div class="flex items-center gap-2">
						<Input
							class="font-mono text-[0.8125rem]"
							aria-label="Variable name"
							name="envKey"
							placeholder="KEY"
							type="text"
							bind:value={row.key}
						/>
						<Input
							class="font-mono text-[0.8125rem]"
							aria-label="Value"
							name="envValue"
							placeholder="value"
							type="text"
							bind:value={row.value}
						/>
						<Button
							aria-label="Remove"
							class="text-text-muted shrink-0"
							onclick={() => removeEnvRow(i)}
							size="icon"
							variant="ghost"
						>
							<Trash2 class="size-4" />
						</Button>
					</div>
				{/each}
			</div>
			<div class="flex flex-wrap items-center gap-4">
				<Button onclick={addEnvRow} variant="outline">
					<Plus class="size-4" />
					Add variable
				</Button>
				<EnvPasteButton onImport={importEnvRows} />
			</div>
		</PageSection>

		<PageSection
			description="How the container starts and what it can reach on the server."
			title="Runtime"
		>
			<RuntimeFields
				{errors}
				hostAccess={data.hostAccess}
				showEnvFiles
				values={values ?? {}}
			/>
		</PageSection>

		<PageSection
			description="Ports opened on the server itself, for what isn't a website: SSH, UDP, raw TCP. One already taken is skipped."
			title="Published ports"
		>
			<PublishedPortsFields />
		</PageSection>

		{#if data.linkableTemplates.length > 0}
			<PageSection title="Deploy with it">
				{#snippet description()}
					Pick a database or a cache to start alongside. Use its internal name
					in a variable above as
					<code class="font-mono text-[0.8125rem]">{"{{name}}"}</code>, or one
					of its own variables as
					<code class="font-mono text-[0.8125rem]">{"{{name.ENV_KEY}}"}</code>.
				{/snippet}
				<Input
					class="max-w-70"
					aria-label="Find an app"
					placeholder="Find an app"
					type="search"
					bind:value={linkSearch}
				/>
				<ul class="border-border max-h-96 overflow-y-auto border-y">
					{#each data.linkableTemplates as linkable (linkable.id)}
						{const envKeys = $derived(Object.keys(linkable.envVars ?? {}))}
						{const enabled = $derived(linkEnabled[linkable.id] ?? false)}
						<li
							class={[
								"border-border flex flex-wrap items-center gap-3 border-b px-1 py-3 last:border-b-0 sm:flex-nowrap",
								{ hidden: !linkShown(linkable) },
							]}
						>
							<Checkbox
								id="linkEnabled-{linkable.id}"
								bind:checked={linkEnabled[linkable.id]}
							/>
							<Mark icon={linkable.icon} name={linkable.name} />
							<label
								class="flex min-w-0 flex-1 cursor-pointer flex-col"
								for="linkEnabled-{linkable.id}"
							>
								<span class="text-text font-semibold">{linkable.name}</span>
								<span
									class="text-text-subtle truncate text-[0.8125rem] leading-4.5"
									>{linkable.image}:{linkable.tag}, port {linkable.containerPort}{envKeys.length >
									0
										? `, ${envKeys.join(", ")}`
										: ""}</span
								>
							</label>
							<Input
								class="w-full shrink-0 font-mono text-[0.8125rem] sm:w-48"
								aria-label="Internal name of {linkable.name}"
								disabled={!enabled}
								name="linkAlias.{linkable.id}"
								placeholder={slugify(linkable.name)}
								type="text"
								bind:value={linkAliases[linkable.id]}
							/>
							<input name="linkTemplateId" type="hidden" value={linkable.id} />
							<input
								name="linkEnabled"
								type="hidden"
								value={enabled ? "true" : "false"}
							/>
						</li>
					{/each}
				</ul>
			</PageSection>
		{/if}

		<div class="flex gap-3">
			<Button disabled={submitting} type="submit">
				{#if submitting}
					<Spinner />
					Creating…
				{:else}
					Create template
				{/if}
			</Button>
			<Button href={resolve("templates")} variant="ghost">Cancel</Button>
		</div>
	</form>
</div>
