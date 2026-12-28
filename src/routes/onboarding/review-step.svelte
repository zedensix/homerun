<script lang="ts">
	import { isUiMode, UI_MODE_LABELS } from "#lib/ui/mode.js";

	import StepPanel from "./step-panel.svelte";
	import type { OnboardingWizard } from "./wizard-state.svelte";

	interface Props {
		hidden: boolean;
		wizard: OnboardingWizard;
	}

	const { hidden, wizard }: Props = $props();

	const dnsSummary = $derived(
		[
			wizard.cloudflareEnabled ? "Cloudflare" : null,
			wizard.pangolinEnabled
				? wizard.pangolinNewtId.trim()
					? "Pangolin (Newt on this host)"
					: "Pangolin"
				: null,
		]
			.filter(Boolean)
			.join(", ") || "Not configured",
	);
</script>

{#snippet reviewRow(term: string, value: string, mono = false)}
	<div
		class="flex items-baseline justify-between gap-4 border-b border-border py-3"
	>
		<dt class="text-text-muted shrink-0">{term}</dt>
		<dd
			class="text-text min-w-0 text-right font-semibold break-all {mono
				? 'font-mono text-[0.8125rem]'
				: ''}"
		>
			{value}
		</dd>
	</div>
{/snippet}

<StepPanel
	description="What this instance will start with. Everything here is editable later from Settings."
	{hidden}
	title="Review"
>
	<dl class="border-border border-t">
		{@render reviewRow("Base domain", wizard.baseDomain || "—")}
		{@render reviewRow("Origin", wizard.originPreview, true)}
		{@render reviewRow(
			"Docker socket",
			wizard.dockerSocketPath || "auto-detected",
			true,
		)}
		{@render reviewRow("Shared network", wizard.dockerNetworkName || "—", true)}
		{@render reviewRow("Traefik entrypoint", wizard.traefikEntrypoint || "—")}
		{@render reviewRow("Cert resolver", wizard.traefikCertResolver || "—")}
		{@render reviewRow(
			"Email",
			wizard.smtpEnabled ? wizard.smtpHost || "—" : "Not configured",
		)}
		{@render reviewRow("DNS automation", dnsSummary)}
		{@render reviewRow(
			"Interface",
			isUiMode(wizard.defaultUiMode)
				? `${UI_MODE_LABELS[wizard.defaultUiMode]} mode`
				: "—",
		)}
	</dl>
</StepPanel>
