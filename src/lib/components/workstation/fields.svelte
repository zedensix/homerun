<script lang="ts">
	import * as Select from "@zedensix/ui/select";
	import type { Snippet } from "svelte";
	import { untrack } from "svelte";

	import DevcontainerDetection from "#lib/components/devcontainer-detection.svelte";
	import LoginWallSection from "#lib/components/login-wall-section.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import WorkstationContainerFields from "#lib/components/workstation/container-fields.svelte";
	import WorkstationEditorFields from "#lib/components/workstation/editor-fields.svelte";
	import WorkstationGitFields from "#lib/components/workstation/git-fields.svelte";
	import WorkstationRepoFields from "#lib/components/workstation/repo-fields.svelte";
	import type { ConnectedGitProvider } from "#lib/server/git-connections.js";
	import type { loginWallOptions } from "#lib/server/login-wall/options.js";
	import {
		type DevcontainerConfig,
		mergeDevcontainerForm,
	} from "#lib/workstation/devcontainer.js";
	import type { WorkstationFieldValues } from "#lib/workstation/index.js";

	interface Props {
		children: Snippet;
		hosts: { id: string; name: string }[];
		providers: ConnectedGitProvider[];
		/** Shows only this step's section (see `WORKSTATION_STEPS`), keeping the others mounted so their values survive; every section shows when unset. */
		step?: number | null;
		values: WorkstationFieldValues;
		wall: Awaited<ReturnType<typeof loginWallOptions>>;
	}

	const {
		children,
		hosts,
		providers,
		step = null,
		values,
		wall,
	}: Props = $props();

	function shownAt(index: number): string {
		return step === null || step === index ? "flex flex-col gap-7" : "hidden";
	}

	let remoteHostId = $state(untrack(() => values.remoteHostId ?? ""));
	let current = $state(untrack(() => ({ ...values })));
	let applied = $state(0);
	let repo = $state({ branch: "", gitUrl: "" });
	let anchor = $state<HTMLElement | null>(null);

	function apply(config: DevcontainerConfig) {
		const form = anchor?.closest("form");
		current = mergeDevcontainerForm(
			form ? new FormData(form) : new FormData(),
			current,
			config,
		);
		applied += 1;
	}
</script>

<div class={shownAt(0)}>
	<PageSection title="Basics">
		<div bind:this={anchor}>
			<Fields>
				{@render children()}
				<Field
					for="remoteHostId"
					hint="On a remote host, the IDE's port is published on that host."
					label="Runs on"
				>
					<Select.Root
						name="remoteHostId"
						type="single"
						bind:value={remoteHostId}
					>
						<Select.Trigger class="w-full" id="remoteHostId">
							{hosts.find((host) => host.id === remoteHostId)?.name ??
								"This server"}
						</Select.Trigger>
						<Select.Content>
							<Select.Item label="This server" value="" />
							{#each hosts as host (host.id)}
								<Select.Item label={host.name} value={host.id} />
							{/each}
						</Select.Content>
					</Select.Root>
				</Field>
			</Fields>
		</div>
	</PageSection>
</div>

<div class={shownAt(1)}>
	<WorkstationRepoFields
		onrepochange={(gitUrl, branch) => {
			repo = { branch, gitUrl };
		}}
		{providers}
		{values}
	/>

	<DevcontainerDetection
		branch={repo.branch}
		gitUrl={repo.gitUrl}
		onapply={apply}
		target={step === null
			? "the Editor and Container sections below"
			: "the Editor and Container steps"}
	/>
</div>

<div class={shownAt(2)}>
	{#key applied}
		<WorkstationEditorFields values={current} />
	{/key}
</div>

<div class={shownAt(3)}>
	<WorkstationGitFields {providers} {values} />
</div>

<div class={shownAt(4)}>
	{#key applied}
		<WorkstationContainerFields values={current} />
	{/key}
</div>

<div class={shownAt(5)}>
	<LoginWallSection
		dashboardOrigin={wall.dashboardOrigin}
		emailSignIn={wall.emailSignIn}
		embedded
		oauthProviders={wall.oauthProviders}
		subject="workstation"
		svc={{ ...values, dnsResolvable: true, id: "" }}
		users={wall.users}
	/>
</div>
