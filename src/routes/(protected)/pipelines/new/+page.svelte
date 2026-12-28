<script lang="ts">
	import { resolve } from "$app/paths";
	import { GitBranch } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import EmptyState from "#lib/components/empty-state.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import RepositoryChecklist from "#lib/components/pipelines/repository-checklist.svelte";
	import { title } from "#lib/store/title.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { data, form } = $props();

	onMount(() => title.set("Watch repositories"));

	let submitting = $state(false);
</script>

<div class="page">
	<PageHeader
		description="Their CI runs are read with your connection to the provider."
		title="Watch repositories"
	/>

	{#if data.providers.length === 0}
		<EmptyState
			icon={GitBranch}
			subtitle="Connect GitHub, GitLab or Gitea first, then pick a repository here."
			title="No git provider connected"
		>
			<Button href={resolve("git-providers")} variant="outline"
				>Git providers</Button
			>
		</EmptyState>
	{:else}
		{#if form?.error}
			<Alert>{form.error}</Alert>
		{/if}
		<form
			action="?/watch"
			method="POST"
			{@attach enhanced(
				enhanceToast({
					error: "Couldn't watch those repositories.",
					loading: "Watching the repositories",
					onSettled: () => {
						submitting = false;
					},
					onStart: () => {
						submitting = true;
					},
					success: "Watching them. Their first syncs are queued.",
				}),
			)}
		>
			<RepositoryChecklist
				pending={submitting}
				providers={data.providers}
				watched={data.watched}
			/>
		</form>
	{/if}
</div>
