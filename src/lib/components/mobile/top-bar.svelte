<script lang="ts">
	import { resolve } from "$app/paths";
	import { Search } from "@lucide/svelte";

	import BrandMark from "#lib/components/brand/mark.svelte";
	import ErrorBoundary from "#lib/components/error/boundary.svelte";
	import NotificationBell from "#lib/components/notification/bell.svelte";
</script>

<header
	class="flex shrink-0 items-center gap-2 pt-3 pr-2 pb-1 pl-5 md:hidden"
	data-slot="app-header"
>
	<BrandMark class="flex-1" />
	<a
		class="text-text-muted flex size-11 items-center justify-center rounded-md"
		aria-label="Search"
		href={resolve("search")}
	>
		<Search class="size-5" />
	</a>
	<ErrorBoundary compact>
		<NotificationBell class="size-11" />
	</ErrorBoundary>
</header>
