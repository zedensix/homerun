<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { onMount } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import ErrorBoundary from "#lib/components/error/boundary.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import TabNav from "#lib/components/tab-nav.svelte";
	import { IAC_TOOL_INFO } from "#lib/iac/tools.js";
	import { title } from "#lib/store/title.js";

	const { children, data } = $props();

	onMount(() => title.set(`Infrastructure as code, ${data.project.name}`));

	const scopeLabel = $derived(
		data.scopes.find((option) => option.value === data.project.scope)?.label ??
			"nothing yet",
	);

	const base = $derived(
		resolve("/(protected)/iac/[projectId]", { projectId: data.project.id }),
	);
	const tabs = $derived([
		{
			hasWarning: data.bucket.problem !== null,
			href: base,
			id: "state",
			label: "State",
		},
		{ href: `${base}/drift`, id: "drift", label: "Compare" },
		{ href: `${base}/generate`, id: "generate", label: "Generate files" },
		{ href: `${base}/credentials`, id: "credentials", label: "Credentials" },
		{ href: `${base}/settings`, id: "settings", label: "Settings" },
	]);

	const activeTabId = $derived(
		tabs.find((tab) => page.route.id?.includes(`]/${tab.id}`))?.id ?? "state",
	);
</script>

<div class="page">
	<PageHeader
		description="{IAC_TOOL_INFO[data.project.tool]
			.label}, managing {scopeLabel}."
		title={data.project.name}
	/>

	{#if data.bucket.problem}
		<Alert variant="warning">{data.bucket.problem}</Alert>
	{/if}

	<TabNav active={activeTabId} {tabs}>
		<ErrorBoundary title="This tab hit an error while rendering.">
			{@render children()}
		</ErrorBoundary>
	</TabNav>
</div>
