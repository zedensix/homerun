<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import {
		FileCode2,
		GitCompareArrows,
		History,
		Plus,
		Settings,
	} from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { onMount } from "svelte";

	import EmptyState from "#lib/components/empty-state.svelte";
	import Mark from "#lib/components/mark.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Skeleton from "#lib/components/skeleton.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import TableName from "#lib/components/table/name.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { IAC_TOOL_INFO } from "#lib/iac/tools.js";
	import { title } from "#lib/store/title.js";
	import { timeAgo } from "#lib/ui/formatting.js";

	const { data } = $props();

	onMount(() => title.set("Infrastructure as code"));

	type Project = (typeof data.projects)[number];
	type Drift = Awaited<typeof data.drift>;

	const INTRO =
		"Terraform, OpenTofu and Pulumi projects that manage this server.";

	function projectHref(projectId: string): string {
		return resolve("/(protected)/iac/[projectId]", { projectId });
	}

	function driftSentence(drift: Drift): string {
		const drifted = data.projects.filter(
			(project) => (drift[project.id]?.differences ?? 0) > 0,
		);
		if (drifted.length === 0) {
			return INTRO;
		}
		return drifted.length === 1
			? `${drifted[0].name} no longer matches what is running.`
			: `${drifted.length} projects no longer match what is running.`;
	}

	function differencesLabel(count: number): string {
		return count === 1 ? "1 difference" : `${count} differences`;
	}
</script>

{#snippet stateOf(check: Drift[string] | undefined)}
	{#if !check || check.empty}
		<State
			label="No state yet"
			title={check?.problem ?? undefined}
			tone="off"
		/>
	{:else if check.differences === null}
		<State
			label="Couldn't compare"
			title={check.problem ?? undefined}
			tone="bad"
		/>
	{:else if check.differences > 0}
		<State label={differencesLabel(check.differences)} tone="busy" />
	{:else}
		<State label="In sync" tone="ok" />
	{/if}
{/snippet}

{#snippet menu(project: Project)}
	<RowMenu label="Actions for {project.name}">
		<DropdownMenu.Item onSelect={() => goto(projectHref(project.id))}>
			<History class="size-4" />
			State
		</DropdownMenu.Item>
		<DropdownMenu.Item
			onSelect={() => goto(`${projectHref(project.id)}/generate`)}
		>
			<FileCode2 class="size-4" />
			Generate files
		</DropdownMenu.Item>
		<DropdownMenu.Item
			onSelect={() => goto(`${projectHref(project.id)}/drift`)}
		>
			<GitCompareArrows class="size-4" />
			Compare
		</DropdownMenu.Item>
		<DropdownMenu.Item
			onSelect={() => goto(`${projectHref(project.id)}/settings`)}
		>
			<Settings class="size-4" />
			Settings
		</DropdownMenu.Item>
	</RowMenu>
{/snippet}

<div class="page">
	<PageHeader {description} title="Infrastructure as code">
		{#snippet actions()}
			{#if data.hasStore}
				<Button href={resolve("iac/new")}>
					<Plus class="size-4" />
					New project
				</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if data.projects.length === 0}
		{#if data.hasStore}
			<EmptyState
				icon={FileCode2}
				subtitle="A project keeps its state here and tells you when something drifts."
				title="No projects yet"
			/>
		{:else}
			<EmptyState
				icon={FileCode2}
				subtitle="A project keeps its state in a bucket, so turn on object storage first."
				title="No object storage yet"
			>
				<Button href={resolve("object-storage/built-in")} variant="outline"
					>Set up object storage</Button
				>
			</EmptyState>
		{/if}
	{:else}
		<TableFrame label="Projects">
			<thead>
				<tr>
					<th class="w-[32%]" scope="col">Project</th>
					<th class="w-[20%]" scope="col">Manages</th>
					<th class="w-[20%]" scope="col">State</th>
					<th class="w-[20%]" scope="col">Last change</th>
					<th class="w-[8%]" scope="col"
						><span class="sr-only">Actions</span></th
					>
				</tr>
			</thead>
			<tbody>
				{#each data.projects as project (project.id)}
					<tr data-row>
						<th scope="row">
							<TableName
								detail={IAC_TOOL_INFO[project.tool].label}
								href={projectHref(project.id)}
								name={project.name}
							>
								{#snippet mark()}
									<Mark brand={project.tool} name={project.name} />
								{/snippet}
							</TableName>
						</th>
						<td>{project.scopeLabel ?? "Nothing yet"}</td>
						<td>
							{#await data.drift}
								<Skeleton class="h-4 w-20" />
							{:then drift}
								{@render stateOf(drift[project.id])}
							{/await}
						</td>
						<td>
							{#if project.updatedAt}
								{timeAgo(project.updatedAt)}{project.changedBy
									? ` by ${project.changedBy}`
									: ""}
							{/if}
						</td>
						<td class="text-right!">
							{#await data.drift}
								{@render menu(project)}
							{:then drift}
								{#if (drift[project.id]?.differences ?? 0) > 0}
									<a
										class="text-accent font-semibold hover:underline"
										href="{projectHref(project.id)}/drift">Compare</a
									>
								{:else}
									{@render menu(project)}
								{/if}
							{/await}
						</td>
					</tr>
				{/each}
			</tbody>
		</TableFrame>
	{/if}
</div>

{#snippet description()}
	{#await data.drift}
		{INTRO}
	{:then drift}
		{driftSentence(drift)}
	{/await}
{/snippet}
