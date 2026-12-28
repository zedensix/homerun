<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		available: boolean;
		svc: { dnsResolvable: boolean; httpCacheTtl: number | null };
	}

	const { available, svc }: Props = $props();

	let submitting = $state(false);
</script>

{#snippet description()}
	Traefik answers repeated requests itself. Each visitor gets their own copies,
	and responses marked <code>no-store</code> are never kept.
{/snippet}

<PageSection class="gap-7" {description} title="Response cache">
	{#if !available}
		<p class="text-text-muted">
			An admin turns on <strong class="text-text">HTTP cache</strong> in Settings,
			Networking first.
		</p>
	{:else}
		<SettingsForm
			id="service-cache"
			action="?/updateCache"
			disabled={submitting}
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't save the cache setting.",
					loading: "Saving the cache setting",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: "Saved. Redeploy for it to take effect.",
				}),
			)}
		>
			<SettingsFields>
				<SettingsField
					for="httpCacheTtl"
					hint="Blank turns it off. Applies on the next deploy."
					label="Cache for (seconds)"
				>
					<Input
						id="httpCacheTtl"
						max="86400"
						min="1"
						name="httpCacheTtl"
						placeholder="Off"
						type="number"
						value={svc.httpCacheTtl ?? ""}
					/>
				</SettingsField>
				<div class="max-sm:hidden"></div>
			</SettingsFields>
		</SettingsForm>
	{/if}
</PageSection>
