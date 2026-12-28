<script lang="ts">
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { setMode } from "mode-watcher";
	import { onMount, untrack } from "svelte";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsChoice from "#lib/components/settings/choice.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SurfacePreview from "#lib/components/surface-preview.svelte";
	import { PER_PAGE_OPTIONS } from "#lib/list/sorts.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { UI_MODE_DESCRIPTIONS, UI_MODE_LABELS } from "#lib/ui/mode.js";
	import { PALETTES } from "#lib/ui/palettes.js";
	import { DEFAULT_SURFACE, PRESETS } from "#lib/ui/surfaces.js";
	import { TAB_LAYOUT_LABELS, TAB_LAYOUTS } from "#lib/ui/tab-layout.js";
	import { saveToast } from "#lib/ui/toast.js";

	const { data } = $props();

	const DEFAULT_ACCENT = "#8b1e3f";
	const DEFAULT_CHARTS = [
		"#b8325a",
		"#c2418f",
		"#3b8fc4",
		"#2f9e6e",
		"#d99a2b",
	];

	// Seeded once from the initial load : untrack() is intentional, not a
	// lint workaround (same pattern as /settings' own $state seeds).
	let theme = $state(untrack(() => data.preferences.theme));
	let palette = $state(
		untrack(
			() =>
				data.preferences.palette ??
				(data.preferences.accentColor ? "custom" : ""),
		),
	);
	let perPage = $state(untrack(() => String(data.preferences.perPage)));
	let tabLayout = $state(untrack(() => data.preferences.tabLayout));
	let uiMode = $derived<string>(data.preferences.uiMode ?? "");
	let preset = $state<string>(untrack(() => data.preferences.preset ?? ""));

	const presetName = $derived(PRESETS.find((p) => p.id === preset)?.name);

	/** Shows the picked preset, or Lanes when there's none, on this page before it's saved. */
	function preview() {
		document.documentElement.dataset.surface = preset || DEFAULT_SURFACE;
	}
	let accentColor = $state(
		untrack(() => data.preferences.accentColor ?? DEFAULT_ACCENT),
	);

	const choices = [
		{
			accent: DEFAULT_ACCENT,
			charts: DEFAULT_CHARTS,
			id: "",
			name: "Bordeaux",
		},
		...PALETTES,
	];

	const themeLabels: Record<typeof theme, string> = {
		dark: "Dark",
		light: "Light",
		system: "Match system",
	};

	/** A picker tile's classes: the picked one has the accent's outline. */
	function tileClass(picked: boolean): string {
		return `flex flex-col gap-3 rounded-md border p-3 text-left ${
			picked
				? "border-accent ring-accent ring-1"
				: "border-border-light hover:bg-surface-2"
		}`;
	}

	onMount(() => title.set("Appearance"));
</script>

{#snippet overridden()}
	{#if presetName}
		<p class="text-warn text-xs">
			The {presetName} preset overrides this while it's on. It's kept for when you
			pick None.
		</p>
	{/if}
{/snippet}

<PageSection
	description="Simple hides the engineering features. They keep working, and their pages stay reachable."
	title="Interface"
>
	<SettingsForm
		id="appearance-ui-mode"
		action="?/updateUiMode"
		{@attach enhanced(saveToast("Interface mode"))}
	>
		<SettingsChoice
			label="Interface"
			name="uiMode"
			options={[
				{
					hint: UI_MODE_DESCRIPTIONS.simple,
					label: UI_MODE_LABELS.simple,
					value: "simple",
				},
				{
					hint: UI_MODE_DESCRIPTIONS.advanced,
					label: UI_MODE_LABELS.advanced,
					value: "advanced",
				},
				{
					hint: `Whatever an admin set for everyone, ${UI_MODE_LABELS[data.instanceUiMode].toLowerCase()} today`,
					label: "Follow this Homerun",
					value: "",
				},
			]}
			bind:value={uiMode}
		/>
	</SettingsForm>
</PageSection>

<PageSection title="Theme">
	{@render overridden()}
	<SettingsForm
		id="appearance-theme"
		action="?/updateTheme"
		{@attach enhanced(saveToast("Theme"))}
	>
		<SelectRoot
			name="theme"
			type="single"
			bind:value={theme}
			onValueChange={() => setMode(theme)}
		>
			<SelectTrigger class="w-64 max-w-full" id="theme" aria-label="Theme">
				{themeLabels[theme]}
			</SelectTrigger>
			<SelectContent>
				<SelectItem label="Match system" value="system" />
				<SelectItem label="Light" value="light" />
				<SelectItem label="Dark" value="dark" />
			</SelectContent>
		</SelectRoot>
	</SettingsForm>
</PageSection>

<PageSection description="The accent, and the hues charts use." title="Colors">
	{@render overridden()}
	<SettingsForm
		id="appearance-colors"
		action="?/updateColors"
		{@attach enhanced(saveToast("Colors"))}
	>
		<input name="palette" type="hidden" value={palette} />
		<input name="accentColor" type="hidden" value={accentColor} />
		<div class="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
			{#each choices as choice (choice.id)}
				<button
					class={tileClass(palette === choice.id)}
					aria-pressed={palette === choice.id}
					onclick={() => {
						palette = choice.id;
					}}
					type="button"
				>
					<span class="text-text font-semibold">
						{choice.name}{choice.id === "" ? " (default)" : ""}
					</span>
					<span class="flex gap-1">
						<span
							style="background-color: {choice.accent}"
							class="size-5 rounded-full"
						></span>
						{#each choice.charts as hue, index (index)}
							<span
								style="background-color: {hue}"
								class="size-5 rounded-full opacity-80"
							></span>
						{/each}
					</span>
				</button>
			{/each}
			<label class="cursor-pointer {tileClass(palette === 'custom')}">
				<span class="text-text font-semibold">Custom</span>
				<input
					class="border-border h-5 w-16 cursor-pointer rounded border p-0"
					aria-label="Custom accent color"
					oninput={() => {
						palette = "custom";
					}}
					type="color"
					bind:value={accentColor}
				/>
			</label>
		</div>
	</SettingsForm>
</PageSection>

<PageSection
	description="A complete look from another era, with its own theme and colors. Picking one previews it on this page."
	title="Presets"
>
	<SettingsForm
		id="appearance-preset"
		action="?/updatePreset"
		{@attach enhanced(saveToast("Preset"))}
	>
		<input name="preset" type="hidden" value={preset} />
		<div class="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3">
			{#each [{ description: "Your own theme and colors.", id: "", name: "None" }, ...PRESETS] as option (option.id)}
				<button
					class={tileClass(preset === option.id)}
					aria-pressed={preset === option.id}
					onclick={() => {
						preset = option.id;
						preview();
					}}
					type="button"
				>
					<SurfacePreview surface={option.id || DEFAULT_SURFACE} />
					<span class="flex flex-col gap-0.5">
						<span class="text-text font-semibold">{option.name}</span>
						<span class="text-text-subtle text-xs">{option.description}</span>
					</span>
				</button>
			{/each}
		</div>
	</SettingsForm>
</PageSection>

<PageSection
	description="Above the page, or in a column beside it on wide screens."
	title="Tabs"
>
	<SettingsForm
		id="appearance-tabs"
		action="?/updateTabLayout"
		{@attach enhanced(saveToast("Tab layout"))}
	>
		<SelectRoot name="tabLayout" type="single" bind:value={tabLayout}>
			<SelectTrigger class="w-64 max-w-full" id="tabLayout" aria-label="Tabs"
				>{TAB_LAYOUT_LABELS[tabLayout]}</SelectTrigger
			>
			<SelectContent>
				{#each TAB_LAYOUTS as option (option)}
					<SelectItem label={TAB_LAYOUT_LABELS[option]} value={option} />
				{/each}
			</SelectContent>
		</SelectRoot>
	</SettingsForm>
</PageSection>

<PageSection title="Lists">
	<SettingsForm
		id="appearance-lists"
		action="?/updatePerPage"
		{@attach enhanced(saveToast("Page size"))}
	>
		<SelectRoot name="perPage" type="single" bind:value={perPage}>
			<SelectTrigger class="w-64 max-w-full" id="perPage" aria-label="Rows"
				>{perPage} per page</SelectTrigger
			>
			<SelectContent>
				{#each PER_PAGE_OPTIONS as option (option)}
					<SelectItem label="{option} per page" value={String(option)} />
				{/each}
			</SelectContent>
		</SelectRoot>
	</SettingsForm>
</PageSection>
