<script lang="ts">
	import { goto, refreshAll } from "$app/navigation";
	import { page } from "$app/state";
	import { RefreshCw } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { toast } from "svelte-sonner";

	import { inputClass } from "#lib/components/form-styles.js";
	import PageSection from "#lib/components/page/section.svelte";
	import Segmented from "#lib/components/segmented.svelte";
	import State from "#lib/components/status/state.svelte";
	import { timeAgo } from "#lib/ui/formatting.js";
	import { toastError } from "#lib/ui/toast.js";

	const { data } = $props();

	let query = $state("");
	$effect(() => {
		query = data.q;
	});

	const views = [
		{ id: "all", label: "All" },
		{ id: "problems", label: "Problems" },
		{ id: "deliveries", label: "Deliveries" },
	] as const;

	const counts = $derived(
		[
			{ label: "bounced", value: data.summary.bounced },
			{ label: "delayed", value: data.summary.deferred },
			{ label: "failed sign-ins", value: data.summary.failedSignIns },
			{ label: "other errors", value: data.summary.errors },
		].filter((count) => count.value > 0),
	);

	function withParam(key: string, value: string): string {
		const url = new URL(page.url.href);
		if (value) {
			url.searchParams.set(key, value);
		} else {
			url.searchParams.delete(key);
		}
		return `${url.pathname}${url.search}`;
	}

	function search(event: SubmitEvent) {
		event.preventDefault();
		void goto(withParam("q", query.trim()), { reset: false });
	}

	function handleRefresh() {
		return toast.promise(refreshAll(), {
			error: (err) => toastError(err, "Couldn't reload the logs."),
			loading: "Reloading the logs",
			success: "Logs reloaded.",
		});
	}
</script>

{#if data.failures.length > 0}
	<PageSection
		description="Delayed mail is retried for five days before it bounces."
		title="Mail that wasn't delivered"
	>
		<ul class="border-border divide-border divide-y border-y">
			{#each data.failures as failure, index (index)}
				<li class="flex flex-col gap-1 py-3">
					<div class="flex flex-wrap items-center justify-between gap-x-6">
						<span class="text-text font-semibold wrap-anywhere"
							>{failure.recipient}</span
						>
						<span class="flex items-center gap-4">
							{#if failure.time}
								<span class="text-text-muted">{timeAgo(failure.time)}</span>
							{/if}
							<State
								label={failure.status === "bounced" ? "Bounced" : "Delayed"}
								tone={failure.status === "bounced" ? "bad" : "busy"}
							/>
						</span>
					</div>
					<p class="text-text-muted font-mono text-xs break-all">
						{failure.reason}
					</p>
				</li>
			{/each}
		</ul>
	</PageSection>
{/if}

<div class="flex flex-col gap-5">
	<div class="flex flex-wrap items-center gap-2">
		<form class="w-full sm:w-64" onsubmit={search}>
			<input
				class={inputClass}
				aria-label="Search the logs"
				placeholder="Filter by address or word"
				type="search"
				bind:value={query}
			/>
		</form>
		<Segmented
			active={data.view}
			label="Filter lines"
			segments={views.map((view) => ({
				href: withParam("view", view.id === "all" ? "" : view.id),
				id: view.id,
				label: view.label,
			}))}
		/>
		<Segmented
			active={String(data.tail)}
			label="How many lines to read"
			segments={data.tailChoices.map((choice) => ({
				href: withParam("tail", String(choice)),
				id: String(choice),
				label: `Last ${choice}`,
			}))}
		/>
		<Button class="sm:ml-auto" onclick={handleRefresh} variant="outline"
			><RefreshCw class="size-4" />Reload</Button
		>
	</div>

	{#if data.lines.length === 0}
		<p class="text-text-muted py-6">
			{data.total === 0
				? "Nothing logged yet. The mail server may not be running."
				: "Nothing matches. Try another word or show all."}
		</p>
	{:else}
		<p class="text-text-muted">
			{data.lines.length} of the last {data.total} lines{counts.length > 0
				? `, with ${counts.map((count) => `${count.value} ${count.label}`).join(", ")}`
				: ""}.
		</p>
		<pre
			class="border-border max-h-[70vh] overflow-auto border-y py-3 font-mono text-xs leading-relaxed">{#each data.lines as line, index (index)}<span
				class="block whitespace-pre-wrap {line.level === 'error'
					? 'text-bad'
					: line.level === 'warn'
						? 'text-warn'
						: 'text-text'}">{line.raw}</span
			>{/each}</pre>
	{/if}
</div>
