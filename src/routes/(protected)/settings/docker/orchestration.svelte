<script lang="ts">
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";

	import Alert from "#lib/components/alert.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		mode: string;
		networkName: string;
		unavailableReason: string | null | undefined;
	}

	const { mode, networkName, unavailableReason }: Props = $props();

	let picked = $derived(mode);
</script>

<PageSection
	description="Swarm restarts services with no downtime, runs replicas and spreads them over several machines. Standalone runs one container per service."
	title="Orchestration"
>
	<SettingsForm
		id="orchestration"
		action="?/updateOrchestration"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't apply the orchestration mode.",
				loading: "Applying the orchestration mode",
				onFailure: () => {
					picked = mode;
				},
				success: (data) =>
					(data?.orchestrationSteps as string[] | undefined)?.at(-1) ??
					"Orchestration settings saved.",
			}),
		)}
	>
		{#if unavailableReason}
			<Alert title="Swarm isn't available on this daemon" variant="warning">
				{unavailableReason}
			</Alert>
		{/if}
		<SettingsFields>
			<SettingsField
				for="orchestrationMode"
				hint="Services keep the old mode until their next deploy"
				label="Mode"
			>
				<SelectRoot name="orchestrationMode" type="single" bind:value={picked}>
					<SelectTrigger class="w-full" id="orchestrationMode">
						{picked === "swarm" ? "Swarm" : "Standalone"}
					</SelectTrigger>
					<SelectContent>
						<SelectItem label="Standalone" value="standalone" />
						<SelectItem
							disabled={Boolean(unavailableReason)}
							label={unavailableReason
								? "Swarm (needs rootful Docker)"
								: "Swarm"}
							value="swarm"
						/>
					</SelectContent>
				</SelectRoot>
			</SettingsField>
			<div class="max-sm:hidden"></div>
		</SettingsFields>
		{#if picked === "swarm" && mode !== "swarm"}
			<Alert title="What changes with swarm" variant="info">
				<ul class="list-disc space-y-1 pl-4">
					<li>
						Saving runs <code>docker swarm init</code> if needed, creates the
						<code>{networkName}-swarm</code> network and restarts Traefik, so this
						page may blink.
					</li>
					<li>Privileged mode and device mappings are ignored.</li>
					<li>
						Every service shares the <code>{networkName}-swarm</code> network instead
						of its stack's own.
					</li>
					<li>
						The terminal, pre-backup commands and per-replica stats only reach
						replicas on this server.
					</li>
					<li>
						With several machines, volumes stay on one of them and images built
						here need a build cache registry.
					</li>
				</ul>
			</Alert>
		{/if}
	</SettingsForm>
</PageSection>
