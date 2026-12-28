<script lang="ts">
	import { refreshAll } from "$app/navigation";
	import { Button } from "@zedensix/ui/button";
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
	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import {
		parseUpdateScope,
		type PinCandidates,
		UPDATE_SCOPE_LABELS,
		UPDATE_SCOPES,
	} from "#lib/image/versions.js";
	import type { Service } from "#lib/server/db/schema.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	import PinDialog from "./pin-dialog.svelte";
	import UpdateOffer from "./update-offer.svelte";

	interface Props {
		service: Pick<
			Service,
			| "image"
			| "pinnedFromTag"
			| "pinnedLocally"
			| "tag"
			| "updateCheck"
			| "updateCheckEnabled"
			| "updateScope"
			| "updateTrialEnabled"
		>;
	}

	const { service }: Props = $props();

	let pinDialog = $state<PinDialog>();
	let pinning = $state(false);
	let watchSaving = $state(false);
	let checking = $state(false);
	let updateCheckEnabled = $derived(service.updateCheckEnabled);
	let updateTrialEnabled = $derived(service.updateTrialEnabled);
	let updateScope = $derived<string>(service.updateScope);
	const scopeLabel = $derived(
		UPDATE_SCOPE_LABELS[parseUpdateScope(updateScope) ?? "major"],
	);

	const check = $derived(service.updateCheck);
	const checkHint = $derived.by(() => {
		if (!check) {
			return "Looks for a newer image in the registry.";
		}
		const when = `Checked ${timeAgo(check.checkedAt)}`;
		return check.available ? `${when}.` : `Up to date. ${when}.`;
	});
</script>

{#snippet description()}
	Deploys <code class="wrap-anywhere">{service.image}:{service.tag}</code
	>{#if service.pinnedFromTag}, pinned from
		<code>{service.pinnedFromTag}</code>{service.pinnedLocally
			? " and tagged on this host"
			: ""}{/if}.
{/snippet}

<PageSection class="gap-7" {description} title="Version">
	{#if check?.error}
		<p class="text-bad">{check.error}</p>
	{/if}
	{#if check?.available}
		<UpdateOffer {check} tag={service.tag} />
	{/if}

	<div class="-mb-7 [&>div]:border-b-0">
		<SettingsToggles>
			<SettingRow hint={checkHint} label="Updates">
				<form
					action="?/checkUpdates"
					method="POST"
					{@attach enhanced(
						enhanceToast({
							loading: "Checking the registry",
							onComplete: () => refreshAll(),
							onSettled: () => {
								checking = false;
							},
							onStart: () => {
								checking = true;
							},
							success: (data) =>
								data?.available
									? `Found :${String(data.available)}.`
									: "No update found.",
						}),
					)}
				>
					<Button loading={checking} type="submit" variant="outline">
						Check for updates
					</Button>
				</form>
			</SettingRow>
			<SettingRow
				hint={service.pinnedFromTag
					? "Unpin to follow the moving tag again."
					: "Stay on the release that's running, even when the tag moves."}
				label="Pinned version"
			>
				{#if service.pinnedFromTag}
					<form
						action="?/unpin"
						method="POST"
						{@attach enhanced(
							enhanceToast({
								loading: "Unpinning",
								success: (data) =>
									`Back on :${String(data?.tag ?? "")}. Redeploy to pull it.`,
							}),
						)}
					>
						<Button type="submit" variant="outline">Unpin</Button>
					</form>
				{:else}
					<form
						action="?/findPin"
						method="POST"
						{@attach enhanced(
							enhanceToast({
								loading: "Looking up the running image's tags",
								onSettled: () => {
									pinning = false;
								},
								onStart: () => {
									pinning = true;
								},
								onSuccess: (data) => {
									if (data?.pin) {
										pinDialog?.show(data.pin as PinCandidates);
									}
								},
								success: "Looked up.",
							}),
						)}
					>
						<Button loading={pinning} type="submit" variant="outline">
							Pin version
						</Button>
					</form>
				{/if}
			</SettingRow>
		</SettingsToggles>
	</div>

	<SettingsForm
		id="update-watch"
		action="?/updateWatch"
		disabled={watchSaving}
		{@attach enhanced(
			enhanceToast({
				loading: "Saving update checks",
				onSettled: () => {
					watchSaving = false;
				},
				onStart: () => {
					watchSaving = true;
				},
				success: "Update checks saved.",
			}),
		)}
	>
		<SettingsToggles>
			<SettingsToggle
				hint="Looks every 6 hours and sends an Update available notification."
				id="updateCheckEnabled"
				label="Watch for updates"
				name="updateCheckEnabled"
				bind:checked={updateCheckEnabled}
			/>
			{#if updateCheckEnabled}
				<SettingsToggle
					hint="Starts the new version in a throwaway container with copies of the volumes. It reaches the real database, so turn this off for an app that migrates its database on startup."
					id="updateTrialEnabled"
					label="Try new versions before notifying"
					name="updateTrialEnabled"
					bind:checked={updateTrialEnabled}
				/>
			{/if}
		</SettingsToggles>
		{#if updateCheckEnabled}
			<SettingsFields>
				<SettingsField
					for="updateScope"
					hint="A tag that isn't a version, like latest, ignores this"
					label="Offer"
				>
					<SelectRoot name="updateScope" type="single" bind:value={updateScope}>
						<SelectTrigger class="w-full" id="updateScope">
							{scopeLabel}
						</SelectTrigger>
						<SelectContent>
							{#each UPDATE_SCOPES as scope (scope)}
								<SelectItem label={UPDATE_SCOPE_LABELS[scope]} value={scope} />
							{/each}
						</SelectContent>
					</SelectRoot>
				</SettingsField>
				<div class="max-sm:hidden"></div>
			</SettingsFields>
		{:else}
			<input name="updateScope" type="hidden" value={updateScope} />
			<input
				name="updateTrialEnabled"
				type="hidden"
				value={updateTrialEnabled ? "on" : ""}
			/>
		{/if}
	</SettingsForm>
</PageSection>

<PinDialog bind:this={pinDialog} image={service.image} />
