<script lang="ts">
	import { resolve } from "$app/paths";

	import TabNav from "#lib/components/tab-nav.svelte";

	interface Props {
		active: "compose" | "git" | "image";
		/** Switches between image and repository in place; without it both are links to the form. */
		onSelect?: (source: "git" | "image") => void;
		/** The stack the service goes into, kept from one tab to the next. */
		stackId?: string | null;
	}

	const { active, onSelect, stackId }: Props = $props();

	/** One of the tabs' pages, with the stack and any other parameter. */
	function href(path: string, params: Record<string, string> = {}): string {
		const query = new URLSearchParams({
			...params,
			...(stackId ? { stackId } : {}),
		}).toString();
		return query ? `${path}?${query}` : path;
	}

	const tabs = $derived([
		{
			href: onSelect ? undefined : href(resolve("services/new")),
			id: "image",
			label: "Docker image",
		},
		{
			href: onSelect
				? undefined
				: href(resolve("services/new"), { source: "git" }),
			id: "git",
			label: "Git repository",
		},
		{ href: href(resolve("templates")), id: "template", label: "Template" },
		{
			href: href(resolve("services/import")),
			id: "compose",
			label: "Compose file",
		},
	]);
</script>

<TabNav
	{active}
	onSelect={(id) => onSelect?.(id === "git" ? "git" : "image")}
	{tabs}
/>
