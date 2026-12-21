<script lang="ts">
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import { setMode } from "mode-watcher";
	import { onMount, untrack } from "svelte";

	import PanelHeader from "#lib/components/panel-header.svelte";
	import SaveButton from "#lib/components/save-button.svelte";
	import SurfacePreview from "#lib/components/surface-preview.svelte";
	import UiModePicker from "#lib/components/ui-mode-picker.svelte";
	import { PER_PAGE_OPTIONS } from "#lib/list/sorts.js";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { UI_MODE_LABELS } from "#lib/ui/mode.js";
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

	onMount(() => title.set("Appearance"));
</script>

{#snippet overridden()}
	{#if presetName}
		<span class="text-accent mt-1 block text-xs font-medium">
			The {presetName} preset overrides this while it's on. It's kept for when you
			pick None.
		</span>
	{/if}
{/snippet}

<div class="space-y-6">
	<section class="panel rounded-md">
		<PanelHeader title="Interface">
			{#snippet description()}
				How much of Homerun the dashboard shows you. Simple mode hides the
				engineering features from the sidebar and the tabs; they keep working
				and their pages stay reachable. The profile menu switches it too.
			{/snippet}
			{#snippet trailing()}
				<SaveButton form="appearance-ui-mode" />
			{/snippet}
		</PanelHeader>
		<form
			id="appearance-ui-mode"
			action="?/updateUiMode"
			class="space-y-4 p-5"
			method="POST"
			{@attach enhanced(saveToast("Interface mode"))}
		>
			<UiModePicker
				follow={{
					description: `Whatever an admin set for this instance, ${UI_MODE_LABELS[data.instanceUiMode].toLowerCase()} today.`,
					label: "Follow the instance default",
				}}
				name="uiMode"
				bind:value={uiMode}
			/>
		</form>
	</section>

	<section class="panel rounded-md">
		<PanelHeader title="Presets">
			{#snippet description()}
				A complete look from another era: its own theme and colors, overriding
				the ones below while it's on. Picking one previews it on this page; save
				to keep it.
			{/snippet}
			{#snippet trailing()}
				<SaveButton form="appearance-preset" />
			{/snippet}
		</PanelHeader>
		<form
			id="appearance-preset"
			action="?/updatePreset"
			class="space-y-4 p-5"
			method="POST"
			{@attach enhanced(saveToast("Preset"))}
		>
			<input name="preset" type="hidden" value={preset} />
			<div class="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-3">
				{#each [{ description: "Your own theme and colors below.", id: "", name: "None" }, ...PRESETS] as option (option.id)}
					<button
						aria-pressed={preset === option.id}
						class="flex flex-col gap-3 rounded-md border p-3 text-left transition-colors {preset ===
						option.id
							? 'border-accent bg-accent-light'
							: 'border-border hover:bg-surface-2'}"
						onclick={() => {
							preset = option.id;
							preview();
						}}
						type="button"
					>
						<SurfacePreview surface={option.id || DEFAULT_SURFACE} />
						<span>
							<span class="text-text block text-sm font-medium">
								{option.name}
							</span>
							<span class="text-text-muted block text-xs">
								{option.description}
							</span>
						</span>
					</button>
				{/each}
			</div>
		</form>
	</section>

	<!-- ═══ Theme ═══ -->
	<section class="panel rounded-md">
		<PanelHeader title="Theme">
			{#snippet description()}
				"Match system" follows your OS's own light/dark setting and updates live
				if it changes.
				{@render overridden()}
			{/snippet}
			{#snippet trailing()}
				<SaveButton form="appearance-theme" />
			{/snippet}
		</PanelHeader>
		<form
			id="appearance-theme"
			action="?/updateTheme"
			class="space-y-4 p-5"
			method="POST"
			{@attach enhanced(saveToast("Theme"))}
		>
			<SelectRoot
				name="theme"
				type="single"
				bind:value={theme}
				onValueChange={(e) => setMode(theme)}
			>
				<SelectTrigger id="theme">
					{themeLabels[theme]}
				</SelectTrigger>
				<SelectContent>
					<SelectItem label="Match system" value="system" />
					<SelectItem label="Light" value="light" />
					<SelectItem label="Dark" value="dark" />
				</SelectContent>
			</SelectRoot>
		</form>
	</section>

	<!-- ═══ Colors ═══ -->
	<section class="panel rounded-md">
		<PanelHeader title="Colors">
			{#snippet description()}
				A palette sets the accent (buttons, links, tab icons) and the hues
				charts, category tiles and the background use, all picked to go
				together. Custom sets the accent alone.
				{@render overridden()}
			{/snippet}
			{#snippet trailing()}
				<SaveButton form="appearance-colors" />
			{/snippet}
		</PanelHeader>
		<form
			id="appearance-colors"
			action="?/updateColors"
			class="space-y-4 p-5"
			method="POST"
			{@attach enhanced(saveToast("Colors"))}
		>
			<input name="palette" type="hidden" value={palette} />
			<input name="accentColor" type="hidden" value={accentColor} />
			<div class="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
				{#each choices as choice (choice.id)}
					<button
						class="flex flex-col gap-2 rounded-md border p-3 text-left transition-colors {palette ===
						choice.id
							? 'border-accent bg-accent-light'
							: 'border-border hover:bg-surface-2'}"
						onclick={() => {
							palette = choice.id;
						}}
						type="button"
					>
						<span class="text-text text-sm font-medium">
							{choice.name}{choice.id === "" ? " (default)" : ""}
						</span>
						<span class="flex gap-1">
							<span
								class="size-5 rounded-full"
								style="background-color: {choice.accent}"
							></span>
							{#each choice.charts as hue, index (index)}
								<span
									class="size-5 rounded-full opacity-80"
									style="background-color: {hue}"
								></span>
							{/each}
						</span>
					</button>
				{/each}
				<label
					class="flex cursor-pointer flex-col gap-2 rounded-md border p-3 transition-colors {palette ===
					'custom'
						? 'border-accent bg-accent-light'
						: 'border-border hover:bg-surface-2'}"
				>
					<span class="text-text text-sm font-medium">Custom</span>
					<input
						aria-label="Custom accent color"
						class="border-border h-5 w-16 cursor-pointer rounded border p-0"
						oninput={() => {
							palette = "custom";
						}}
						type="color"
						bind:value={accentColor}
					/>
				</label>
			</div>
		</form>
	</section>

	<section class="panel rounded-md">
		<PanelHeader title="Tabs">
			{#snippet description()}
				Where a page's tabs go. Beside the page, they become a column of their
				own next to the content, on screens wide enough for it.
			{/snippet}
			{#snippet trailing()}
				<SaveButton form="appearance-tabs" />
			{/snippet}
		</PanelHeader>
		<form
			id="appearance-tabs"
			action="?/updateTabLayout"
			class="space-y-4 p-5"
			method="POST"
			{@attach enhanced(saveToast("Tab layout"))}
		>
			<SelectRoot name="tabLayout" type="single" bind:value={tabLayout}>
				<SelectTrigger id="tabLayout"
					>{TAB_LAYOUT_LABELS[tabLayout]}</SelectTrigger
				>
				<SelectContent>
					{#each TAB_LAYOUTS as option (option)}
						<SelectItem label={TAB_LAYOUT_LABELS[option]} value={option} />
					{/each}
				</SelectContent>
			</SelectRoot>
		</form>
	</section>

	<section class="panel rounded-md">
		<PanelHeader title="Lists">
			{#snippet description()}
				How many rows every paginated list shows per page by default.
			{/snippet}
			{#snippet trailing()}
				<SaveButton form="appearance-lists" />
			{/snippet}
		</PanelHeader>
		<form
			id="appearance-lists"
			action="?/updatePerPage"
			class="space-y-4 p-5"
			method="POST"
			{@attach enhanced(saveToast("Page size"))}
		>
			<SelectRoot name="perPage" type="single" bind:value={perPage}>
				<SelectTrigger id="perPage">{perPage} per page</SelectTrigger>
				<SelectContent>
					{#each PER_PAGE_OPTIONS as option (option)}
						<SelectItem label="{option} per page" value={String(option)} />
					{/each}
				</SelectContent>
			</SelectRoot>
		</form>
	</section>
</div>
