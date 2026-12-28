<script lang="ts">
	import { resolve } from "$app/paths";
	import { Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Textarea } from "@zedensix/ui/textarea";

	import {
		parsePathPatterns,
		PATH_PATTERN_PRESETS,
	} from "#lib/auth/path-patterns.js";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		blockedPageAvailable: boolean;
		blockedPaths: string[];
		dnsResolvable: boolean;
	}

	const { blockedPageAvailable, blockedPaths, dnsResolvable }: Props = $props();

	let saving = $state(false);
	let text = $derived(blockedPaths.join("\n"));

	function addPreset(patterns: string[]) {
		text = [...new Set([...parsePathPatterns(text), ...patterns])].join("\n");
	}
</script>

<PageSection
	class="gap-7"
	description="Requests to these paths get a 403 and never reach the app."
	title="Blocked paths"
>
	{#if !dnsResolvable}
		<p class="text-text-muted">
			This service has no public address, so there's nothing to block.
		</p>
	{:else}
		<SettingsForm
			id="blocked-paths"
			action="?/updateBlockedPaths"
			disabled={saving}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the blocked paths.",
					loading: "Saving blocked paths",
					onSettled: () => {
						saving = false;
					},
					onStart: () => {
						saving = true;
					},
					success: (data) =>
						(data as { redeploying?: boolean } | undefined)?.redeploying
							? "Blocked paths saved. Redeploying so Traefik picks them up."
							: "Blocked paths saved. They apply on the next deploy.",
				}),
			)}
		>
			<SettingsField for="blockedPaths" label="Patterns">
				{#snippet hint()}
					One per line. <code>.git</code> blocks it anywhere in the path, a
					leading
					<code>/</code> only from the root. <code>*</code> matches anything,
					<code>?</code> one character.
				{/snippet}
				<Textarea
					class="font-mono"
					id="blockedPaths"
					name="blockedPaths"
					placeholder={".env\n.git\n/admin\n*.sql"}
					rows={5}
					bind:value={text}
				/>
			</SettingsField>
			<div class="flex flex-wrap gap-2">
				{#each PATH_PATTERN_PRESETS as preset (preset.id)}
					<Button
						onclick={() => addPreset(preset.patterns)}
						title={preset.description}
						type="button"
						variant="outline"
					>
						<Plus class="size-4" />
						{preset.label}
					</Button>
				{/each}
			</div>
			<p class="text-text-subtle text-xs">
				{#if blockedPageAvailable}
					Visitors see the Blocked path page from
					<a
						class="text-accent hover:underline"
						href={resolve("settings/error-pages")}>Settings, Error pages</a
					>. An address that keeps trying is banned, see
					<a
						class="text-accent hover:underline"
						href={resolve("settings/ip-bans")}>Settings, IP bans</a
					>.
				{:else}
					Repeated attempts don't lead to an IP ban until Traefik's dynamic
					config directory is set in Settings, Networking.
				{/if}
			</p>
		</SettingsForm>
	{/if}
</PageSection>
