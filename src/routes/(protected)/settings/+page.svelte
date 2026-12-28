<script lang="ts">
	import type { SubmitFunction } from "$app/forms";
	import { resolve } from "$app/paths";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";

	import { can } from "#lib/auth/permissions.js";
	import {
		nextPasskeyRpId,
		strandedPasskeyCount,
	} from "#lib/auth/security-policy.js";
	import AppVersion from "#lib/components/app-version.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsChoice from "#lib/components/settings/choice.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsHeading from "#lib/components/settings/heading.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { getReleaseStatus } from "#lib/remote/self-update.remote.js";
	import { getSetupStatus } from "#lib/remote/setup.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import {
		DEFAULT_UI_MODE,
		UI_MODE_DESCRIPTIONS,
		UI_MODE_LABELS,
		UI_MODES,
	} from "#lib/ui/mode.js";
	import { enhanceToast, saveToast } from "#lib/ui/toast.js";

	import ResourceLimits from "./resource-limits.svelte";

	const { data } = $props();

	const setup = getSetupStatus();
	const issues = $derived(setup.current?.issuesByField ?? {});

	const CHANNEL_LABELS = {
		canary: "Canary",
		nightly: "Nightly",
		stable: "Stable",
	} as const;
	let updateChannel = $derived(data.settings.updateChannel ?? "stable");
	let defaultUiMode = $derived<string>(
		data.settings.defaultUiMode ?? DEFAULT_UI_MODE,
	);

	const domain = $derived(
		data.settings.baseDomain ?? data.envDefaults.baseDomain,
	);
	const derivedOrigin = $derived(
		data.settings.baseDomain
			? `${data.settings.authOrigin?.startsWith("http://") ? "http" : "https"}://${data.settings.baseDomain}`
			: null,
	);
	const originIsDerived = $derived(
		!data.settings.authOrigin ||
			(!!data.settings.baseDomain &&
				(data.settings.authOrigin === `https://${data.settings.baseDomain}` ||
					data.settings.authOrigin === `http://${data.settings.baseDomain}`)),
	);
	let baseDomainInput = $derived(data.settings.baseDomain ?? "");
	let dashboardUrlInput = $derived(
		originIsDerived ? "" : (data.settings.authOrigin ?? ""),
	);
	const nextRpId = $derived(
		nextPasskeyRpId(baseDomainInput, dashboardUrlInput),
	);
	const stranded = $derived(
		strandedPasskeyCount(data.passkeyRpId, nextRpId, data.passkeyCount),
	);
	const strandedPasskeys = $derived(
		stranded === 1
			? "The 1 registered passkey"
			: `All ${stranded} registered passkeys`,
	);
	let strandDialogOpen = $state(false);
	let strandConfirmed = false;
	let coreForm = $state<HTMLFormElement>();

	const saveCore = saveToast("General settings");
	const guardedSaveCore: SubmitFunction = (input) => {
		if (stranded > 0 && !strandConfirmed) {
			input.cancel();
			strandDialogOpen = true;
			return;
		}
		strandConfirmed = false;
		return saveCore(input);
	};
</script>

<SettingsForm
	id="core-settings"
	action="?/updateCore"
	bind:ref={coreForm}
	{@attach enhanced(guardedSaveCore)}
>
	<SettingsHeading title="General" />
	<SettingsFields>
		<SettingsField
			for="baseDomain"
			hint="New services get a name under this domain"
			issue={issues.baseDomain}
			label="Base domain"
		>
			<Input
				id="baseDomain"
				name="baseDomain"
				oninput={(event) => {
					baseDomainInput = event.currentTarget.value;
				}}
				placeholder={data.envDefaults.baseDomain}
				type="text"
				value={data.settings.baseDomain ?? ""}
			/>
		</SettingsField>
		<SettingsField
			for="serviceSubdomain"
			hint="With “apps”, a service gets name.apps.{domain} from its next deploy"
			label="Services subdomain"
		>
			<Input
				id="serviceSubdomain"
				name="serviceSubdomain"
				placeholder="none"
				spellcheck="false"
				type="text"
				value={data.settings.serviceSubdomain ?? ""}
			/>
		</SettingsField>
		<SettingsField
			for="authOrigin"
			hint="Where this dashboard opens, port included. Blank follows the base domain"
			issue={stranded > 0
				? `This moves the dashboard from ${data.passkeyRpId} to ${nextRpId}. ${strandedPasskeys} will stop working: a passkey only signs in on the hostname it was created on.`
				: undefined}
			label="Dashboard URL"
		>
			<Input
				id="authOrigin"
				name="authOrigin"
				oninput={(event) => {
					dashboardUrlInput = event.currentTarget.value;
				}}
				placeholder={derivedOrigin ??
					data.envDefaults.authOrigin ??
					"https://example.com"}
				type="text"
				value={originIsDerived ? "" : (data.settings.authOrigin ?? "")}
			/>
		</SettingsField>
		<SettingsField
			for="authCheckUrl"
			hint="Traefik calls it for services that require a login, from inside its container"
			issue={issues.authCheckUrl}
			label="Auth-check URL"
		>
			<Input
				id="authCheckUrl"
				name="authCheckUrl"
				placeholder={data.envDefaults.authCheckUrl}
				type="text"
				value={data.settings.authCheckUrl ?? ""}
			/>
		</SettingsField>
	</SettingsFields>
	<SettingsToggles>
		<SettingsToggle
			checked={data.settings.authOrigin
				? data.settings.authOrigin.startsWith("https://")
				: true}
			hint="Open the dashboard over https"
			id="useHttps"
			label="Use HTTPS"
			name="useHttps"
		/>
		<SettingsToggle
			checked={data.settings.authCrossSubdomainCookies ?? false}
			hint={issues.authCrossSubdomainCookies ??
				"Send the session cookie to every subdomain of the base domain"}
			id="authCrossSubdomainCookies"
			label="Stay signed in across subdomains"
			name="authCrossSubdomainCookies"
		/>
	</SettingsToggles>
</SettingsForm>

<div class="border-border border-t pt-6">
	<AppVersion
		admin={can(data.permissions, "settings", "write")}
		variant="row"
	/>
</div>

<PageSection
	description="Which releases the update notice offers."
	title="Release channel"
>
	<SettingsForm
		id="release-channel"
		action="?/updateChannel"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't change the release channel.",
				loading: "Saving the release channel",
				onComplete: () => getReleaseStatus().refresh(),
				onFailure: () => {
					updateChannel = data.settings.updateChannel ?? "stable";
				},
				success: "Release channel saved.",
			}),
		)}
	>
		<SettingsFields>
			<SettingsField for="updateChannel" label="Channel">
				{#snippet hint()}
					{#if updateChannel === "canary"}
						Every build that passed the end-to-end tests, ahead of the next
						stable release
					{:else if updateChannel === "nightly"}
						Every build before those tests run, so it can ship a broken one
					{:else}
						Tested releases only. Coming back to a more stable channel doesn't
						downgrade
					{/if}
				{/snippet}
				<SelectRoot
					name="updateChannel"
					type="single"
					bind:value={updateChannel}
				>
					<SelectTrigger class="w-full" id="updateChannel"
						>{CHANNEL_LABELS[updateChannel]}</SelectTrigger
					>
					<SelectContent>
						<SelectItem label="Stable" value="stable" />
						<SelectItem label="Canary" value="canary" />
						<SelectItem label="Nightly" value="nightly" />
					</SelectContent>
				</SelectRoot>
			</SettingsField>
			<div class="max-sm:hidden"></div>
		</SettingsFields>
	</SettingsForm>
</PageSection>

<PageSection
	description="What every account sees until it picks its own from its profile. A page simple mode hides still opens from a link."
	title="Interface mode"
>
	<SettingsForm
		id="ui-mode"
		action="?/updateUiMode"
		{@attach enhanced(saveToast("Interface mode"))}
	>
		<SettingsChoice
			label="Interface mode"
			name="defaultUiMode"
			options={UI_MODES.map((mode) => ({
				hint: UI_MODE_DESCRIPTIONS[mode],
				label: UI_MODE_LABELS[mode],
				value: mode,
			}))}
			bind:value={defaultUiMode}
		/>
	</SettingsForm>
</PageSection>

<PageSection title="Resource limits">
	{#snippet description()}
		Past its soft limit a resource sends a warning; past its hard one, new
		services are refused until it drops back. Every crossing is under
		<a
			class="text-accent font-semibold hover:underline"
			href={resolve("/(protected)/monitoring/incidents")}>Incidents</a
		>.
	{/snippet}
	<ResourceLimits
		thresholds={data.resourceThresholds}
		timing={data.resourceAlertTiming}
	/>
</PageSection>

<ConfirmDialog
	bind:open={strandDialogOpen}
	confirmLabel="Save anyway"
	description={`Saving moves the dashboard to ${nextRpId ?? "a new hostname"}. ${strandedPasskeys} on this instance will stop working, and anyone who relies on one has to sign in another way and register a new passkey.`}
	onConfirm={() => {
		strandConfirmed = true;
		coreForm?.requestSubmit();
	}}
	title="Strand registered passkeys?"
/>
