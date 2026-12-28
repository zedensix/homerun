<script lang="ts">
	import { resolve } from "$app/paths";
	import { Input } from "@zedensix/ui/input";
	import { Textarea } from "@zedensix/ui/textarea";

	import Alert from "#lib/components/alert.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { ERROR_PAGE_KINDS } from "#lib/traefik/error-pages.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data } = $props();

	const stored = $derived(data.errorPages);
	let showPoweredBy = $derived(stored.showPoweredBy ?? true);

	const previewStatus = {
		blocked: 403,
		notFound: 404,
		notReady: 404,
		unavailable: 503,
		waking: 503,
	};
</script>

{#if !data.published}
	<Alert variant="warning">
		Traefik keeps showing its own error pages until its dynamic config directory
		is set.
	</Alert>
{/if}

<PageSection
	description="What visitors see when no app answers an address. It also dresses the sign-in pages of protected apps."
	title="Branding"
>
	<SettingsForm
		id="error-pages-branding"
		action="?/updateBranding"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the branding.",
				loading: "Saving error page branding",
				success: "Branding saved.",
			}),
		)}
	>
		<SettingsFields>
			<SettingsField for="brandName" label="Brand name">
				<Input
					id="brandName"
					name="brandName"
					placeholder={data.defaults.brandName}
					type="text"
					value={stored.brandName ?? ""}
				/>
			</SettingsField>
			<SettingsField
				for="logoUrl"
				hint="Replaces the Homerun mark and the name next to it"
				label="Logo URL"
			>
				<Input
					id="logoUrl"
					name="logoUrl"
					placeholder="https://example.com/logo.svg"
					type="url"
					value={stored.logoUrl ?? ""}
				/>
			</SettingsField>
			<SettingsField for="accentColor" label="Accent colour">
				<Input
					id="accentColor"
					name="accentColor"
					placeholder="#8b2942"
					type="text"
					value={stored.accentColor ?? ""}
				/>
			</SettingsField>
		</SettingsFields>
		<SettingsToggles>
			<SettingsToggle
				hint="A small line under a page that carries another brand name"
				id="showPoweredBy"
				label="Show Powered by Homerun"
				name="showPoweredBy"
				bind:checked={showPoweredBy}
			/>
		</SettingsToggles>
	</SettingsForm>
</PageSection>

<PageSection
	description="Leave one empty for the text shown in it."
	title="Page text"
>
	<SettingsForm
		id="error-pages-text"
		action="?/updateText"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the page text.",
				loading: "Saving error page text",
				success: "Page text saved.",
			}),
		)}
	>
		<div class="border-border divide-border divide-y border-y">
			{#each ERROR_PAGE_KINDS as { kind, label: pageLabel } (kind)}
				<div class="flex flex-col gap-4 py-5">
					<div class="flex items-center justify-between gap-3">
						<h3 class="text-text font-semibold">{pageLabel}</h3>
						<a
							class="text-accent font-semibold hover:underline"
							aria-label="Preview {pageLabel}"
							href="{resolve('/homerun-error/[status]', {
								status: String(previewStatus[kind]),
							})}?preview={kind}"
							rel="noopener"
							target="_blank">Preview</a
						>
					</div>
					<SettingsFields>
						<SettingsField for="{kind}Title" label="Title">
							<Input
								id="{kind}Title"
								name="{kind}Title"
								placeholder={data.defaults.pages[kind].title}
								type="text"
								value={stored.pages?.[kind]?.title ?? ""}
							/>
						</SettingsField>
						<SettingsField for="{kind}Message" label="Message">
							<Textarea
								id="{kind}Message"
								name="{kind}Message"
								placeholder={data.defaults.pages[kind].message}
								rows={2}
								value={stored.pages?.[kind]?.message ?? ""}
							/>
						</SettingsField>
					</SettingsFields>
				</div>
			{/each}
		</div>
	</SettingsForm>
</PageSection>
