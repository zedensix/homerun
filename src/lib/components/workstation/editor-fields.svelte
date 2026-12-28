<script lang="ts">
	import { RefreshCw } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { untrack } from "svelte";
	import { toast } from "svelte-sonner";

	import CodeEditor from "#lib/components/code/editor.svelte";
	import ExtensionPicker from "#lib/components/extension-picker.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import { importSettingsSync } from "#lib/remote/workstations.remote.js";
	import { toastError } from "#lib/ui/toast.js";

	interface Props {
		values: { editorSettings: Record<string, unknown>; extensions: string[] };
	}

	const { values }: Props = $props();

	let extensions = $state(untrack(() => [...values.extensions]));
	let settings = $state(
		untrack(() =>
			Object.keys(values.editorSettings).length > 0
				? JSON.stringify(values.editorSettings, null, 2)
				: "",
		),
	);
	let importing = $state(false);

	function mergedSettings(synced: Record<string, unknown>): string {
		const text = settings.trim();
		if (!text) {
			return JSON.stringify(synced, null, 2);
		}
		let current: unknown;
		try {
			current = JSON.parse(text);
		} catch {
			throw new Error("Fix the settings.json below before importing into it.");
		}
		if (
			typeof current !== "object" ||
			current === null ||
			Array.isArray(current)
		) {
			throw new Error("The settings.json below must be a JSON object.");
		}
		return JSON.stringify({ ...current, ...synced }, null, 2);
	}

	async function importCallback() {
		importing = true;
		try {
			const synced = await importSettingsSync();
			const nextSettings = synced.settings
				? mergedSettings(synced.settings)
				: settings;
			const added = synced.extensions.filter((id) => !extensions.includes(id));
			extensions = [...extensions, ...added];
			settings = nextSettings;
			return {
				added: added.length,
				missing: synced.missingExtensions,
				settings: synced.settings ? Object.keys(synced.settings).length : 0,
			};
		} finally {
			importing = false;
		}
	}

	function handleImport() {
		return toast.promise(importCallback(), {
			error: (error) => toastError(error, "Couldn't import from Settings Sync"),
			loading: "Reading your VS Code Settings Sync",
			success: ({ added, missing, settings: count }) => {
				const base = `Added ${added} extension${added === 1 ? "" : "s"} and ${count} setting${count === 1 ? "" : "s"}`;
				return missing.length > 0
					? `${base}; not on Open VSX: ${missing.join(", ")}`
					: base;
			},
		});
	}
</script>

<PageSection
	description="Applied on every start, by code-server and openvscode-server."
	title="Editor"
>
	{#snippet action()}
		<Button
			disabled={importing}
			onclick={handleImport}
			type="button"
			variant="outline"
		>
			<RefreshCw class="size-4" />
			Import from Settings Sync
		</Button>
	{/snippet}
	<Field
		for="extensions"
		hint="From Open VSX. One you remove here is uninstalled on the next start, the ones you install in the IDE stay."
		label="Extensions"
	>
		<ExtensionPicker id="extensions" bind:value={extensions} />
	</Field>
	<Field
		for="editorSettings"
		hint="Replaces the IDE's own settings on every start. Leave it empty to keep what you set there."
		label="settings.json"
	>
		<CodeEditor
			id="editorSettings"
			class="min-h-40"
			language="json"
			name="editorSettings"
			placeholder={'{\n  "workbench.colorTheme": "Default Dark Modern",\n  "editor.formatOnSave": true\n}'}
			bind:value={settings}
		/>
	</Field>
</PageSection>
