<script lang="ts">
	import { resolve } from "$app/paths";
	import { ChevronRight, Plus } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import EntityToolbar, {
		type FilterGroup,
	} from "#lib/components/entity/toolbar.svelte";
	import Mark from "#lib/components/mark.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import Pagination from "#lib/components/pagination.svelte";
	import { templateCategoryIcon } from "#lib/constants.js";
	import { title } from "#lib/store/title.js";
	import { templateCategoryLabel } from "#lib/template/categories.js";

	const { data } = $props();

	type Template = (typeof data.builtins)[number];

	onMount(() => title.set("Templates"));

	const quick = {
		key: "category",
		label: "Show",
		options: [
			{ label: "All", value: "" },
			{ label: "Analytics", value: "analytics" },
			{ label: "Databases", value: "database" },
			{ label: "Developer tools", value: "development" },
			{ label: "Media", value: "media" },
		],
	};

	const filters = $derived<FilterGroup[]>([
		{
			key: "category",
			label: "Category",
			options: data.categories.map(({ category, count }) => ({
				count,
				icon: templateCategoryIcon(category),
				label: templateCategoryLabel(category),
				value: category,
			})),
		},
	]);

	const query = $derived(data.stack ? `?stackId=${data.stack.id}` : "");
</script>

{#snippet list(templates: Template[], label: string)}
	<ul
		class="grid grid-cols-[repeat(auto-fill,minmax(min(18.75rem,100%),1fr))] gap-x-10"
		aria-label={label}
	>
		{#each templates as tmpl (tmpl.id)}
			<li class="border-border border-b">
				<a
					class="group text-text flex min-h-18 items-center gap-3.5 py-3"
					href="{resolve('/(protected)/templates/[templateId]', {
						templateId: tmpl.id,
					})}{query}"
				>
					<Mark
						glyph={templateCategoryIcon(tmpl.category)}
						icon={tmpl.icon}
						name={tmpl.name}
					/>
					<span class="flex min-w-0 flex-1 flex-col">
						<span class="font-bold group-hover:underline">{tmpl.name}</span>
						{#if tmpl.description}
							<span
								class="text-text-subtle line-clamp-2 text-[0.8125rem] leading-4.5"
								title={tmpl.description}>{tmpl.description}</span
							>
						{/if}
					</span>
					<ChevronRight class="text-text-subtle size-4 shrink-0" />
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

<div class="page">
	<PageHeader
		description={data.stack
			? `Pick an app to add to ${data.stack.name}.`
			: "Pick an app, give it a name, it runs."}
		title="Templates"
	>
		{#snippet actions()}
			<Button href={resolve("templates/new")}>
				<Plus class="size-4" />
				New template
			</Button>
		{/snippet}
	</PageHeader>

	<div class="flex flex-col gap-5">
		<EntityToolbar
			{filters}
			pageParams={["bpage", "cpage"]}
			placeholder="Find an app"
			{quick}
		/>

		{#if data.builtins.length + data.custom.length === 0}
			<p class="text-text-muted py-6">
				Nothing matches. Try another word or show all.
			</p>
		{/if}

		{#if data.custom.length > 0}
			<section class="flex flex-col gap-2">
				<h2 class="section-title">Yours</h2>
				{@render list(data.custom, "Your templates")}
				<Pagination
					label="custom templates"
					page={data.customPage}
					pageParam="cpage"
					perPage={data.customPerPage}
					total={data.customTotal}
				/>
			</section>
		{/if}

		{#if data.builtins.length > 0}
			<section class="flex flex-col gap-2">
				{#if data.custom.length > 0}
					<h2 class="section-title">Built in</h2>
				{/if}
				{@render list(data.builtins, "Built-in templates")}
				<Pagination
					label="built-in templates"
					page={data.builtinsPage}
					pageParam="bpage"
					perPage={data.builtinsPerPage}
					total={data.builtinsTotal}
				/>
			</section>
		{/if}
	</div>

	<p class="text-text-subtle text-xs">
		Icons by <a
			class="underline"
			href="https://dashboardicons.com"
			rel="noopener noreferrer"
			target="_blank">Dashboard Icons</a
		>
		(<a
			class="underline"
			href="https://www.apache.org/licenses/LICENSE-2.0"
			rel="noopener noreferrer"
			target="_blank">Apache 2.0</a
		>),
		<a
			class="underline"
			href="https://devicon.dev"
			rel="noopener noreferrer"
			target="_blank">Devicon</a
		>
		(MIT) and
		<a
			class="underline"
			href="https://simpleicons.org"
			rel="noopener noreferrer"
			target="_blank">Simple Icons</a
		> (CC0). Logos are their owners' trademarks.
	</p>
</div>
