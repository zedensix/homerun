<script lang="ts">
	import { goto } from "$app/navigation";
	import { page as appPage } from "$app/state";
	import { Button } from "@zedensix/ui/button";

	interface Props {
		label?: string;
		page: number;
		pageParam?: string;
		perPage: number;
		total: number;
	}

	const {
		page,
		perPage,
		total,
		pageParam = "page",
		label = "items",
	}: Props = $props();

	const lastPage = $derived(Math.max(1, Math.ceil(total / perPage)));
	const first = $derived(total === 0 ? 0 : (page - 1) * perPage + 1);
	const last = $derived(Math.min(page * perPage, total));

	function goToPage(next: number) {
		const params = new URLSearchParams(appPage.url.search);
		if (next <= 1) {
			params.delete(pageParam);
		} else {
			params.set(pageParam, String(next));
		}
		const query = params.toString();
		void goto(`${appPage.url.pathname}${query ? `?${query}` : ""}`, {
			reset: false,
		});
	}
</script>

{#if total > perPage}
	<div
		class="flex flex-wrap items-center justify-between gap-4"
		data-slot="pagination"
	>
		<p class="text-text-muted">{first} to {last} of {total} {label}</p>
		<div class="flex items-center gap-2">
			<Button
				disabled={page <= 1}
				onclick={() => goToPage(page - 1)}
				variant="outline"
			>
				Previous
			</Button>
			<Button
				disabled={page >= lastPage}
				onclick={() => goToPage(page + 1)}
				variant="outline"
			>
				Next
			</Button>
		</div>
	</div>
{/if}
