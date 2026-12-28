<script lang="ts">
	import { Hammer, Package } from "@lucide/svelte";
	import { Input } from "@zedensix/ui/input";
	import {
		Select as SelectRoot,
		SelectContent,
		SelectItem,
		SelectTrigger,
	} from "@zedensix/ui/select";
	import type { SvelteSet } from "svelte/reactivity";

	import { BUILTIN_BUILD_CACHE } from "#lib/build/cache.js";
	import { BUILD_METHOD_LABELS } from "#lib/build/methods.js";
	import Field from "#lib/components/delivery/field.svelte";
	import GitBuildFields from "#lib/components/git/build-fields.svelte";
	import ImageTagField from "#lib/components/image/tag-field.svelte";
	import { PULL_POLICIES } from "#lib/deploy/pull-policy.js";

	import type { ServiceDraft } from "./draft.svelte";
	import { errorClass, fieldGrid, label } from "./field-classes";
	import OptionRow from "./option-row.svelte";
	import type { DeployData, FieldErrors } from "./types";

	interface Props {
		data: DeployData;
		draft: ServiceDraft;
		errors: FieldErrors;
		opened: SvelteSet<string>;
	}

	const { data, draft, errors, opened }: Props = $props();

	const git = $derived(draft.buildSource === "git");
	const pullPolicy = $derived(
		PULL_POLICIES.find((option) => option.value === draft.pullPolicy) ??
			PULL_POLICIES[0],
	);
	const cache = $derived.by(() => {
		if (!draft.buildCacheRegistryId) {
			return "no cache";
		}
		return draft.buildCacheRegistryId === BUILTIN_BUILD_CACHE
			? "built-in cache"
			: "its own cache";
	});
	const access = $derived(
		draft.registryUsername
			? `signed in as ${draft.registryUsername}`
			: "public registry",
	);
	const summary = $derived(
		git
			? `${BUILD_METHOD_LABELS[draft.gitBuildMethod]}, ${cache}`
			: `Tag ${draft.tag || "latest"}, ${access}`,
	);
</script>

<OptionRow
	icon={git ? Hammer : Package}
	id="source"
	label={git ? "Build" : "Image source"}
	{opened}
	{summary}
>
	{#if git}
		<GitBuildFields
			{errorClass}
			{errors}
			labelClass={label}
			registries={data.buildCacheRegistries}
			bind:buildCacheRegistryId={draft.buildCacheRegistryId}
			bind:gitBakeFile={draft.gitBakeFile}
			bind:gitBuildContext={draft.gitBuildContext}
			bind:gitBuildMethod={draft.gitBuildMethod}
			bind:gitBuildTarget={draft.gitBuildTarget}
			bind:gitDockerfilePath={draft.gitDockerfilePath}
		/>
	{:else}
		<div class={fieldGrid}>
			<Field for="tag" label="Tag">
				<ImageTagField
					image={draft.image}
					registryUrl={draft.registryUrl}
					registryUsername={draft.registryUsername}
					bind:tag={draft.tag}
				/>
			</Field>
			<Field for="pullPolicy" hint={pullPolicy.description} label="Pull">
				<SelectRoot
					name="pullPolicy"
					type="single"
					bind:value={draft.pullPolicy}
				>
					<SelectTrigger class="w-full" id="pullPolicy">
						{pullPolicy.label}
					</SelectTrigger>
					<SelectContent>
						{#each PULL_POLICIES as option (option.value)}
							<SelectItem label={option.label} value={option.value} />
						{/each}
					</SelectContent>
				</SelectRoot>
			</Field>
		</div>
	{/if}

	<div class="flex flex-col gap-1">
		<h3 class="text-text font-bold">Private registry</h3>
		<p class="text-text-muted">
			{git
				? "Only if the build starts from a private image."
				: "Only if the image isn't public."}
		</p>
	</div>
	<div class={fieldGrid}>
		<Field for="registryUrl" label="Registry">
			<Input
				id="registryUrl"
				name="registryUrl"
				placeholder="Docker Hub"
				type="text"
				bind:value={draft.registryUrl}
			/>
		</Field>
		<Field for="registryUsername" label="Username">
			<Input
				id="registryUsername"
				autocomplete="off"
				name="registryUsername"
				type="text"
				bind:value={draft.registryUsername}
			/>
		</Field>
		<Field for="registryPassword" label="Password or token">
			<Input
				id="registryPassword"
				autocomplete="new-password"
				name="registryPassword"
				type="password"
			/>
		</Field>
	</div>
</OptionRow>
