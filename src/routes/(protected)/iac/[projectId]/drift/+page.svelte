<script lang="ts">
	import { resolve } from "$app/paths";
	import { GitCompareArrows } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";

	import EmptyState from "#lib/components/empty-state.svelte";
	import PageSection from "#lib/components/page/section.svelte";
	import Segmented from "#lib/components/segmented.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import { formatDriftValue } from "#lib/iac/drift.js";
	import { IAC_TOOL_INFO } from "#lib/iac/tools.js";

	const { data } = $props();

	const tool = $derived(IAC_TOOL_INFO[data.project.tool]);
</script>

{#if data.stacks.length > 1 && data.stack}
	<Segmented
		active={data.stack}
		label="Pulumi stacks"
		segments={data.stacks.map((stack) => ({
			href: `?${new URLSearchParams({ stack })}`,
			id: stack,
			label: stack,
		}))}
	/>
{/if}

{#if data.problem}
	<EmptyState
		icon={GitCompareArrows}
		subtitle={data.problem}
		title="Nothing to compare yet"
	/>
{:else if data.report}
	{const report = $derived(data.report)}
	<PageSection
		class="gap-2"
		description={report.drifted.length > 0
			? `Different from the last apply. ${tool.plan} shows them, and applying puts them back.`
			: `Nothing. ${report.inSync} managed objects match the state.`}
		title="Changed"
	>
		{#if report.drifted.length > 0}
			<TableFrame label="Changed objects">
				<thead>
					<tr>
						<th class="w-[34%]" scope="col">Object</th>
						<th class="w-[18%]" scope="col">Setting</th>
						<th class="w-[24%]" scope="col">In the state</th>
						<th class="w-[24%]" scope="col">Running</th>
					</tr>
				</thead>
				<tbody>
					{#each report.drifted as resource (resource.address)}
						{#each resource.changes as change, index (change.attribute)}
							<tr data-row>
								<th scope="row">
									<span
										class="text-text font-mono text-[0.8125rem] font-semibold wrap-anywhere"
										>{index === 0 ? resource.address : ""}</span
									>
								</th>
								<td>{change.attribute}</td>
								{#if change.sensitive}
									<td colspan="2">Secret value changed</td>
								{:else}
									<td>
										<span class="font-mono text-[0.8125rem] wrap-anywhere"
											>{formatDriftValue(change.state)}</span
										>
									</td>
									<td>
										<span
											class="text-text font-mono text-[0.8125rem] wrap-anywhere"
											>{formatDriftValue(change.live)}</span
										>
									</td>
								{/if}
							</tr>
						{/each}
					{/each}
				</tbody>
			</TableFrame>
		{/if}
	</PageSection>

	{#if report.missing.length > 0}
		<PageSection
			class="gap-2"
			description="In the state, but deleted here. Applying creates them again."
			title="Missing"
		>
			{@render objects(
				"Missing objects",
				report.missing.map((resource) => ({
					detail: resource.id,
					key: resource.address,
					name: resource.address,
				})),
			)}
		</PageSection>
	{/if}

	{#if report.unmanaged.length > 0}
		<PageSection
			action={generate}
			class="gap-2"
			description="Running, but not in this state."
			title="Not managed"
		>
			{@render objects(
				"Objects not managed",
				report.unmanaged.map((object) => ({
					detail: object.type,
					key: `${object.type}:${object.id}`,
					name: object.label,
				})),
			)}
		</PageSection>
	{/if}
{/if}

{#snippet generate()}
	<Button
		href={resolve("/(protected)/iac/[projectId]/generate", {
			projectId: data.project.id,
		})}
		variant="outline">Generate files</Button
	>
{/snippet}

{#snippet objects(
	label: string,
	rows: { detail: string; key: string; name: string }[],
)}
	<ul aria-label={label}>
		{#each rows as row (row.key)}
			<li
				class="border-border flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b py-2"
			>
				<span class="text-text min-w-0 font-semibold wrap-anywhere"
					>{row.name}</span
				>
				<span
					class="text-text-muted min-w-0 font-mono text-[0.8125rem] wrap-anywhere"
					>{row.detail}</span
				>
			</li>
		{/each}
	</ul>
{/snippet}
