<script lang="ts">
	import { resolve } from "$app/paths";
	import { setMode } from "mode-watcher";
	import { tick } from "svelte";

	import { handleSwitchMode } from "#lib/auth/account-actions.js";
	import Segmented from "#lib/components/segmented.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { UI_MODE_LABELS, type UiMode } from "#lib/ui/mode.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	type Theme = "dark" | "light" | "system";

	interface Props {
		theme: Theme;
		uiMode: UiMode;
	}

	const { theme, uiMode }: Props = $props();

	let picked = $derived<Theme>(theme);
	let form = $state<HTMLFormElement>();

	const themes = [
		{ id: "light", label: "Light" },
		{ id: "dark", label: "Dark" },
		{ id: "system", label: "System" },
	];
	const modes = [
		{ id: "simple", label: UI_MODE_LABELS.simple },
		{ id: "advanced", label: UI_MODE_LABELS.advanced },
	];

	/** Previews a theme and saves it. */
	async function pickTheme(value: string) {
		picked = value as Theme;
		setMode(picked);
		await tick();
		form?.requestSubmit();
	}

	/** Switches between simple and advanced mode. */
	function pickMode(value: string) {
		if (value !== uiMode) {
			void handleSwitchMode(value as UiMode);
		}
	}
</script>

<div
	class="border-border divide-border flex flex-col divide-y border-y md:hidden"
	data-slot="mobile-account"
>
	<div class="flex items-center justify-between gap-3 py-3">
		<span class="text-text font-semibold">Interface</span>
		<Segmented
			active={uiMode}
			label="Interface"
			onSelect={pickMode}
			segments={modes}
		/>
	</div>
	<div class="flex items-center justify-between gap-3 py-3">
		<span class="text-text font-semibold">Theme</span>
		<Segmented
			active={picked}
			label="Theme"
			onSelect={pickTheme}
			segments={themes}
		/>
	</div>
	<form
		action="{resolve('profile/appearance')}?/updateTheme"
		bind:this={form}
		class="hidden"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the theme.",
				loading: "Saving the theme",
				success: "Theme saved.",
			}),
		)}
	>
		<input name="theme" type="hidden" value={picked} />
	</form>
</div>
