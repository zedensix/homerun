<script lang="ts">
	import { dev } from "$app/env";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import { Button } from "@zedensix/ui/button";
	import { cn } from "@zedensix/ui/utils";
	import { onMount } from "svelte";

	import { title } from "#lib/store/title.js";

	interface Props {
		normalHeight: boolean;
	}

	const { normalHeight = false }: Props = $props();

	const heading =
		"text-text text-[1.75rem] leading-tight font-bold tracking-tight";

	onMount(() => {
		$title = "Error";
	});
</script>

<div
	class={cn(
		"flex flex-col items-center justify-center gap-2 p-5",
		normalHeight ? "h-full" : "h-screen",
	)}
>
	<div class="mb-6 flex max-w-md flex-col gap-2 text-center">
		<p class="text-text-subtle font-semibold tabular-nums">
			{page.status ?? 500}
		</p>
		{#if page.status === 404}
			<h1 class={heading}>Not found</h1>
			<p class="text-text-muted">
				{dev
					? page.error?.message
					: "This page could not be found. It may have been deleted or moved."}
			</p>
		{:else if page.status === 401 || page.status === 403}
			<h1 class={heading}>You don't have access to this page</h1>
			<p class="text-text-muted">Ask an administrator to let you in.</p>
		{:else}
			<h1 class={heading}>Something went wrong</h1>
			<p class="text-text-muted wrap-anywhere">{page.error?.message}</p>
		{/if}

		{#if page.error?.errorId && page.status === 500}
			<p class="text-text-subtle text-xs">
				Error ID: <span class="font-mono">{page.error.errorId}</span>
			</p>
		{/if}
	</div>

	<Button href={resolve("")}>Go home</Button>
</div>
