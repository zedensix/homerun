<script lang="ts">
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";
	import { untrack } from "svelte";

	import PageSection from "#lib/components/page/section.svelte";
	import Field from "#lib/components/settings/field.svelte";
	import Fields from "#lib/components/settings/fields.svelte";
	import { GIT_PROVIDER_KIND_LABELS } from "#lib/git/provider-kinds.js";
	import type { ConnectedGitProvider } from "#lib/server/git-connections.js";

	interface Props {
		providers?: ConnectedGitProvider[];
		values: {
			gitAuthorEmail: string | null;
			gitAuthorName: string | null;
			gitProviderId: string | null;
		};
	}

	const { providers = [], values }: Props = $props();

	let providerId = $state(untrack(() => values.gitProviderId ?? ""));

	const picked = $derived(providers.find((p) => p.id === providerId));

	function providerLabel(p: ConnectedGitProvider): string {
		return `${GIT_PROVIDER_KIND_LABELS[p.kind]}, ${p.name} (${p.providerUsername})`;
	}
</script>

<PageSection
	description="Who commits from this workstation, and which account pushes."
	title="Git"
>
	<Fields>
		<Field for="gitProviderId" label="Account">
			<Select.Root name="gitProviderId" type="single" bind:value={providerId}>
				<Select.Trigger class="w-full" id="gitProviderId">
					{picked
						? providerLabel(picked)
						: providerId
							? "A provider that's no longer connected"
							: "None"}
				</Select.Trigger>
				<Select.Content>
					<Select.Item label="None" value="" />
					{#each providers as p (p.id)}
						<Select.Item label={providerLabel(p)} value={p.id} />
					{/each}
				</Select.Content>
			</Select.Root>
			{#snippet hint()}
				{#if providers.length === 0}
					Connect a git provider first to push from here.
				{:else}
					Its token is stored in the home directory and set as
					<code>GH_TOKEN</code> or <code>GITLAB_TOKEN</code>. It also replaces
					the IDE password when you open it.
				{/if}
			{/snippet}
		</Field>
		<Field for="gitAuthorName" label="Commit name">
			<Input
				id="gitAuthorName"
				name="gitAuthorName"
				placeholder={picked?.providerUsername ?? "Ada Lovelace"}
				type="text"
				value={values.gitAuthorName ?? ""}
			/>
		</Field>
		<Field for="gitAuthorEmail" label="Commit email">
			<Input
				id="gitAuthorEmail"
				name="gitAuthorEmail"
				placeholder="you@example.com"
				type="email"
				value={values.gitAuthorEmail ?? ""}
			/>
		</Field>
	</Fields>
</PageSection>
