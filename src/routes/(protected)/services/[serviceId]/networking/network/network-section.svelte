<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";

	import AdvancedDisclosure from "#lib/components/advanced-disclosure.svelte";
	import CopyButton from "#lib/components/copy/button.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import SettingsChoice from "#lib/components/service/settings/choice.svelte";
	import SettingsField from "#lib/components/settings/field.svelte";
	import SettingsFields from "#lib/components/settings/fields.svelte";
	import SettingsForm from "#lib/components/settings/form.svelte";
	import SettingsToggle from "#lib/components/settings/toggle.svelte";
	import SettingsToggles from "#lib/components/settings/toggles.svelte";
	import { internalUrl, maskUrlPassword } from "#lib/service/link.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		errors?: Record<string, string[]>;
		publicHost: string;
		submittedValues?: Record<string, string>;
		svc: {
			command: string[] | null;
			containerId: string | null;
			containerPort: number;
			dnsResolvable: boolean;
			envVars: Record<string, string> | null;
			image: string;
			name: string;
			networkMode: string;
			portProtocol: string;
			slug: string;
			swarmServiceId: string | null;
		};
	}

	const {
		errors: portsErrors,
		publicHost,
		submittedValues,
		svc,
	}: Props = $props();

	const internal = $derived(
		internalUrl({ ...svc, envVars: svc.envVars ?? {} }),
	);

	const portsValues = $derived(
		submittedValues ?? {
			containerPort: String(svc.containerPort),
			dnsResolvable: svc.dnsResolvable ? "on" : "",
			networkMode: svc.networkMode,
			portProtocol: svc.portProtocol,
		},
	);
	let submittingPorts = $state(false);

	let networkMode = $derived<string>(portsValues.networkMode || "bridge");

	let portProtocol = $derived<"tcp" | "udp" | "both">(
		(portsValues.portProtocol as "tcp" | "udp" | "both" | undefined) ?? "tcp",
	);
	const portProtocolOptions: [string, string][] = [
		["tcp", "TCP"],
		["udp", "UDP"],
		["both", "Both"],
	];
	const portProtocolLabel = $derived(
		portProtocolOptions.find(([val]) => val === portProtocol)?.[1] ?? "TCP",
	);
</script>

{#snippet description()}
	{#if networkMode === "host"}
		Runs on the host's own network, reached at this machine's address and its
		own port.
	{:else if svc.containerId || svc.swarmServiceId}
		Other services reach it at
		<code class="wrap-anywhere">{maskUrlPassword(internal)}</code>
		<CopyButton
			class="p-0.5 align-middle"
			label="internal URL"
			value={internal}
		/>
	{:else}
		Deploy the service to make it reachable. Changes apply on the next deploy.
	{/if}
{/snippet}

<PageSection class="gap-7" {description} title="Network">
	<SettingsForm
		id="service-network"
		action="?/updatePorts"
		disabled={submittingPorts}
		{@attach enhanced(
			enhanceToast({
				error: "Check the form for errors.",
				loading: "Saving network settings",
				onSettled: () => {
					submittingPorts = false;
				},
				onStart: () => {
					submittingPorts = true;
				},
				success: "Saved. Redeploy for it to take effect.",
			}),
		)}
	>
		<SettingsFields>
			<SettingsField
				error={portsErrors?.containerPort?.[0]}
				for="containerPort"
				label="Container port"
			>
				<Input
					id="containerPort"
					max="65535"
					min="1"
					name="containerPort"
					required
					type="number"
					value={portsValues.containerPort}
				/>
			</SettingsField>
			<SettingsField for="portProtocol" label="Protocol">
				<SelectRoot name="portProtocol" type="single" bind:value={portProtocol}>
					<SelectTrigger class="w-full" id="portProtocol">
						{portProtocolLabel}
					</SelectTrigger>
					<SelectContent>
						{#each portProtocolOptions as [val, lbl] (val)}
							<SelectItem label={lbl} value={val} />
						{/each}
					</SelectContent>
				</SelectRoot>
			</SettingsField>
		</SettingsFields>

		{#if networkMode === "bridge"}
			<SettingsToggles>
				<SettingsToggle
					checked={portsValues.dnsResolvable === "on"}
					hint="Gets a public address at {publicHost}. Off, only other services on the same network reach it."
					id="dnsResolvable"
					label="DNS-resolvable"
					name="dnsResolvable"
				/>
			</SettingsToggles>
		{/if}

		<AdvancedDisclosure
			collapsible={svc.networkMode === "bridge"}
			description="Network mode"
		>
			<SettingsChoice
				hint={networkMode === "host"
					? "Shares this machine's network, for apps that discover devices on it. No stack network and no public address."
					: "The normal mode: the shared network, plus its stack's."}
				label="Network mode"
				name="networkMode"
				options={[
					{ id: "bridge", label: "Bridge" },
					{ id: "host", label: "Host" },
				]}
				bind:value={networkMode}
			/>
		</AdvancedDisclosure>
	</SettingsForm>
</PageSection>
