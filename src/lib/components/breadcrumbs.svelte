<script lang="ts">
	import { page } from "$app/state";
	import { ChevronLeft } from "@lucide/svelte";

	import { allNavItems } from "#lib/ui/nav.js";

	interface Props {
		/** The page's own title: crumbs stop before the one that repeats it. */
		title?: string;
	}

	const { title }: Props = $props();

	const PAGE_PATTERNS = Object.keys(
		import.meta.glob("/src/routes/**/+page.svelte"),
	).map(
		(file) =>
			new RegExp(
				`^${file
					.replace(/^\/src\/routes/, "")
					.replace(/\/\+page\.svelte$/, "")
					.replace(/\/\([^/]+\)/g, "")
					.replace(/\[\.\.\.[^\]]+\]/g, ".+")
					.replace(/\[[^\]]+\]/g, "[^/]+")}/?$`,
			),
	);

	/** Whether a page exists at `href`, so a crumb never links to a path that only exists as a URL prefix. */
	function isPage(href: string): boolean {
		return PAGE_PATTERNS.some((pattern) => pattern.test(href));
	}

	interface Crumb {
		href: string;
		label: string;
	}

	/**
	 * Finds a display name for an id segment among the current page's loaded
	 * data, so `/stacks/<uuid>` reads as the stack's name.
	 */
	function entityName(segment: string): string | null {
		for (const value of Object.values(page.data)) {
			if (value && typeof value === "object" && "id" in value) {
				const entity = value as Record<string, unknown>;
				if (entity.id === segment) {
					const name = entity.name ?? entity.label ?? entity.title;
					if (typeof name === "string" && name) {
						return name;
					}
				}
			}
		}
		return null;
	}

	/** Turns a static path segment like `cron-jobs` into `Cron jobs`. */
	function humanize(segment: string): string {
		const text = decodeURIComponent(segment).replaceAll("-", " ");
		return text.charAt(0).toUpperCase() + text.slice(1);
	}

	/**
	 * Crumbs a page's `load` returns as `crumbRoot` to stand in for its first
	 * URL segment, e.g. a service in a stack reads Stacks › <stack> instead of
	 * Services.
	 */
	function crumbRoot(): Crumb[] | null {
		const root = (page.data as { crumbRoot?: unknown }).crumbRoot;
		return Array.isArray(root) ? (root as Crumb[]) : null;
	}

	/** The pages above this one, nearest last; a top-level page has none. */
	const crumbs = $derived.by<Crumb[]>(() => {
		const segments = page.url.pathname.split("/").filter(Boolean);
		const root = crumbRoot();
		const out: Crumb[] = [];
		let href = "";
		for (const [index, segment] of segments.entries()) {
			href += `/${segment}`;
			if (index === 0 && root) {
				out.push(...root);
				continue;
			}
			const item = allNavItems.find((other) => other.href === href);
			const parent = allNavItems.find((other) => other.href === item?.under);
			if (index === 0 && parent) {
				out.push({ href: parent.href, label: parent.label });
			}
			if (index === segments.length - 1 || !isPage(href)) {
				continue;
			}
			const label = item?.label ?? entityName(segment) ?? humanize(segment);
			out.push({ href, label });
		}
		const own = out.findIndex(
			(crumb, index) => index >= (root?.length ?? 0) && crumb.label === title,
		);
		return own === -1 ? out : out.slice(0, own);
	});
</script>

{#if crumbs.length > 0}
	{const back = $derived(crumbRoot() ? crumbs[0] : crumbs.at(-1))}
	<a
		class="text-text-muted -ml-1 inline-flex min-h-8 items-center gap-1 self-start font-semibold md:hidden"
		href={back?.href}
	>
		<ChevronLeft class="size-4" />
		{back?.label}
	</a>
	<nav class="max-md:hidden" aria-label="Breadcrumb">
		<ol
			class="text-text-subtle flex flex-wrap items-center gap-x-1.5 text-xs font-medium"
		>
			{#each crumbs as crumb, i (crumb.href)}
				<li class="flex min-w-0 items-center gap-1.5">
					{#if i > 0}<span aria-hidden="true">/</span>{/if}
					<a class="hover:text-text max-w-64 truncate" href={crumb.href}
						>{crumb.label}</a
					>
				</li>
			{/each}
		</ol>
	</nav>
{/if}
