<script lang="ts">
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { BLOCK_SEVERITY_OPTIONS } from "#lib/image/scan.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { saveToast } from "#lib/ui/toast.js";

	interface Props {
		blockFixableOnly: boolean;
		blockSeverity: string;
		enabled: boolean;
		required: boolean;
	}

	const { blockFixableOnly, blockSeverity, enabled, required }: Props =
		$props();

	let severity = $derived(blockSeverity);
	const option = $derived(
		BLOCK_SEVERITY_OPTIONS.find((entry) => entry.value === severity) ??
			BLOCK_SEVERITY_OPTIONS[0],
	);
</script>

<PageSection
	description="Every image is scanned before it's deployed. A blocked deploy fails and the previous version keeps running."
	title="Image scanning"
>
	<SettingsForm
		id="image-scanning"
		action="?/updateImageScan"
		{@attach enhanced(saveToast("Image scanning settings"))}
	>
		<SettingsFields>
			<SettingsField
				for="imageScanBlockSeverity"
				hint={option.description}
				label="Block deploys at severity"
			>
				<SelectRoot
					name="imageScanBlockSeverity"
					type="single"
					bind:value={severity}
				>
					<SelectTrigger class="w-full" id="imageScanBlockSeverity">
						{option.label}
					</SelectTrigger>
					<SelectContent>
						{#each BLOCK_SEVERITY_OPTIONS as entry (entry.value)}
							<SelectItem label={entry.label} value={entry.value} />
						{/each}
					</SelectContent>
				</SelectRoot>
			</SettingsField>
			<div class="max-sm:hidden"></div>
		</SettingsFields>
		<SettingsToggles>
			<SettingsToggle
				checked={enabled}
				hint="A service can opt out in its own settings"
				id="imageScanEnabled"
				label="Scan images before deploying"
				name="imageScanEnabled"
			/>
			<SettingsToggle
				checked={blockFixableOnly}
				hint="A vulnerability with no fix yet is still listed, it just doesn't block"
				id="imageScanBlockFixableOnly"
				label="Only block on fixable vulnerabilities"
				name="imageScanBlockFixableOnly"
			/>
			<SettingsToggle
				checked={required}
				hint="Off, an image that can't be scanned is deployed anyway"
				id="imageScanRequired"
				label="Fail deploys when the image can't be scanned"
				name="imageScanRequired"
			/>
		</SettingsToggles>
	</SettingsForm>
</PageSection>
