<script lang="ts">
	import { resolve } from "$app/paths";
	import { Button } from "@zedensix/ui/button";
	import { Spinner } from "@zedensix/ui/spinner";

	import Mark from "#lib/components/mark.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		templates: {
			category: string | null;
			description: string | null;
			icon: string | null;
			id: string;
			name: string;
		}[];
	}

	const { templates }: Props = $props();

	let quickDeploying = $state<string | null>(null);

	function quickDeployEnhance(template: { id: string; name: string }) {
		return enhanceToast({
			error: "Couldn't prepare deployment.",
			loading: `Preparing "${template.name}" for deployment`,
			onSettled: () => {
				quickDeploying = null;
			},
			onStart: () => {
				quickDeploying = template.id;
			},
			success: `"${template.name}" deploying`,
		});
	}
</script>

<PageSection plain title="Deploy an app">
	{#snippet action()}
		<a
			class="text-accent font-semibold hover:underline"
			href={resolve("templates")}>All templates</a
		>
	{/snippet}
	<ul
		class="grid grid-cols-1 gap-x-14 md:grid-cols-2"
		aria-label="One-click templates"
	>
		{#each templates as template (template.id)}
			<li class="border-border flex items-center gap-4 border-b py-4">
				<a
					class="flex min-w-0 flex-1 items-center gap-3"
					href={resolve("/(protected)/templates/[templateId]", {
						templateId: template.id,
					})}
				>
					<Mark icon={template.icon} name={template.name} />
					<span class="flex min-w-0 flex-col">
						<span class="truncate font-semibold">{template.name}</span>
						<span class="text-text-subtle truncate text-xs"
							>{template.description}</span
						>
					</span>
				</a>
				<form
					action="{resolve('templates')}?/quickDeploy"
					method="POST"
					{@attach enhanced(quickDeployEnhance(template))}
				>
					<input name="templateId" type="hidden" value={template.id} />
					<Button
						aria-label="Quick deploy {template.name}"
						disabled={quickDeploying !== null}
						type="submit"
						variant="outline"
					>
						{#if quickDeploying === template.id}
							<Spinner />
						{/if}
						Deploy
					</Button>
				</form>
			</li>
		{/each}
	</ul>
</PageSection>
