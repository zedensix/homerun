<script lang="ts">
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import { Download, ListFilter, Search } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { Input } from "@zedensix/ui/input";
	import * as Select from "@zedensix/ui/select";
	import { onDestroy, type Snippet } from "svelte";

	import Alert from "#lib/components/alert.svelte";
	import AnsiLine from "#lib/components/ansi-line.svelte";
	import Segmented from "#lib/components/segmented.svelte";
	import {
		isErrorLine,
		LOG_RANGE_LABELS,
		LOG_RANGES,
		type LogHistoryView,
	} from "#lib/logs/history.js";
	import { formatDate } from "#lib/ui/formatting.js";
	import { type LiveLine, LiveLog } from "#lib/ui/live-log.svelte.js";

	import Filters, { type LogHistoryDeployment } from "./filters.svelte";

	interface Props {
		deployments?: LogHistoryDeployment[];
		downloadHref: string;
		history: LogHistoryView;
		instanceLabel: string;
		/** Before the search: whose lines these are, when the page can switch. */
		picker?: Snippet;
		/** Where to follow the running container, null when nothing runs. */
		streamUrl?: string | null;
	}

	const {
		deployments,
		downloadHref,
		history,
		instanceLabel,
		picker,
		streamUrl = null,
	}: Props = $props();

	interface Row {
		error: boolean;
		key: string;
		text: string;
		time: string | null;
		title: string;
	}

	const SEARCH_DELAY_MS = 300;

	const { filters } = $derived(history);

	const live = new LiveLog();
	let held = $state.raw<LiveLine[] | null>(null);
	let search = $derived(filters.q);
	let timer: ReturnType<typeof setTimeout> | undefined;

	const narrowed = $derived(
		Boolean(
			filters.from ||
			filters.to ||
			filters.deploymentId ||
			filters.instance ||
			filters.stream,
		),
	);
	let filtersOpen = $state(false);
	const showFilters = $derived(filtersOpen || narrowed || filters.regex);

	const follow = $derived(!(filters.paged || narrowed || history.error));

	$effect(() => {
		const url = follow ? streamUrl : null;
		held = null;
		if (url) {
			void live.open(url);
		}
		return () => live.close();
	});

	onDestroy(() => clearTimeout(timer));

	const newest = $derived(history.page.lines[0]?.time ?? "");

	const matches = $derived.by(() => {
		if (!filters.q) {
			return () => true;
		}
		if (filters.regex) {
			try {
				const pattern = new RegExp(filters.q, "i");
				return (text: string) => pattern.test(text);
			} catch {
				return () => false;
			}
		}
		const word = filters.q.toLowerCase();
		return (text: string) => text.toLowerCase().includes(word);
	});

	/** The followed lines the stored ones don't hold yet, newest first, under the same search and range. */
	const arrived = $derived.by((): Row[] => {
		if (!(follow && streamUrl)) {
			return [];
		}
		const span = LOG_RANGES[filters.range];
		const since =
			span === null ? "" : new Date(Date.now() - span).toISOString();
		return (held ?? live.lines)
			.filter(
				({ text, time }) =>
					(!time ||
						(time.slice(0, 26) > newest.slice(0, 26) && time > since)) &&
					(!filters.errors || isErrorLine(text)) &&
					matches(text),
			)
			.map(({ id, text, time }) => ({
				error: isErrorLine(text),
				key: `live-${id}`,
				text,
				time,
				title: time ?? "",
			}))
			.toReversed();
	});

	const rows = $derived<Row[]>([
		...arrived,
		...history.page.lines.map(({ id, instance, line, time }) => ({
			error: isErrorLine(line),
			key: String(id),
			text: line,
			time,
			title: `${time}, ${instance}`,
		})),
	]);

	const waiting = $derived(
		held && live.lines.length > 0
			? live.lines.filter((line) => line.id > (held?.at(-1)?.id ?? 0)).length
			: 0,
	);

	const footer = $derived.by(() => {
		if (rows.length === 0) {
			return history.oldest || live.lines.length > 0
				? "No line matches. Try another word or a longer time range."
				: follow && streamUrl && !(live.connected || live.error)
					? "Reading the logs."
					: "Nothing written yet.";
		}
		if (held) {
			return waiting > 0 ? `Paused, ${waiting} new.` : "Paused.";
		}
		if (live.connected) {
			return "New lines appear at the top.";
		}
		return history.page.nextCursor
			? ""
			: `Lines are kept ${history.retentionDays} days${history.oldest ? `, the oldest is from ${formatDate(history.oldest)}` : ""}.`;
	});

	/** The page's URL with these search parameters set, or taken out when empty, back on the newest lines. */
	function hrefWith(set: Record<string, string>): string {
		const params = new URLSearchParams(page.url.search);
		params.delete("before");
		for (const [key, value] of Object.entries(set)) {
			if (value) {
				params.set(key, value);
			} else {
				params.delete(key);
			}
		}
		return `?${params}`;
	}

	/** Reloads the lines with these search parameters, without moving the page or the focus. */
	function apply(set: Record<string, string>) {
		clearTimeout(timer);
		void goto(hrefWith(set), { replace: true, reset: false });
	}

	/** Searches once typing stops. */
	function searchSoon() {
		clearTimeout(timer);
		timer = setTimeout(() => apply({ q: search.trim() }), SEARCH_DELAY_MS);
	}

	const today = new Date().toDateString();

	/** A line's time in the browser's time zone, with its day when that isn't today. */
	function stamp(iso: string): string {
		const date = new Date(iso);
		const clock = date.toLocaleTimeString("en-GB");
		return date.toDateString() === today
			? clock
			: `${date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${clock}`;
	}
</script>

<section class="flex min-w-0 flex-col gap-4">
	<div class="flex flex-wrap items-center gap-3">
		{@render picker?.()}
		<form
			class="relative flex-[1_1_260px]"
			onsubmit={(event) => {
				event.preventDefault();
				apply({ q: search.trim() });
			}}
		>
			<Search
				class="text-text-subtle pointer-events-none absolute top-2.5 left-3 size-4"
			/>
			<Input
				class="pl-9.5"
				aria-label="Search logs"
				oninput={searchSoon}
				placeholder="Search logs"
				type="search"
				bind:value={search}
			/>
		</form>
		<Segmented
			active={filters.errors ? "error" : "all"}
			label="Level"
			onSelect={(id) => apply({ level: id === "error" ? "error" : "" })}
			segments={[
				{ id: "all", label: "All" },
				{ id: "error", label: "Errors" },
			]}
		/>
		<Select.Root
			onValueChange={(range) => apply({ from: "", range, to: "" })}
			type="single"
			value={filters.range}
		>
			<Select.Trigger class="w-37.5 max-sm:flex-1" aria-label="Time range">
				{filters.from || filters.to
					? "Custom"
					: LOG_RANGE_LABELS.find(([value]) => value === filters.range)?.[1]}
			</Select.Trigger>
			<Select.Content>
				{#each LOG_RANGE_LABELS as [value, label] (value)}
					<Select.Item {label} {value} />
				{/each}
			</Select.Content>
		</Select.Root>
		<div class="flex">
			<Button
				class={showFilters ? "text-accent" : "text-text-muted"}
				aria-expanded={showFilters}
				aria-label="More filters"
				onclick={() => (filtersOpen = !filtersOpen)}
				size="icon"
				title="More filters"
				variant="ghost"
			>
				<ListFilter class="size-4" />
			</Button>
			<Button
				class="text-text-muted"
				aria-label="Download logs"
				download
				href="{downloadHref}{hrefWith({ range: filters.range })}"
				size="icon"
				title="Download logs"
				variant="ghost"
			>
				<Download class="size-4" />
			</Button>
		</div>
	</div>

	{#if showFilters}
		<Filters {deployments} {history} {instanceLabel} onSet={apply} />
	{/if}

	{#if history.error}
		<Alert title="Couldn't search the logs" variant="warning">
			{history.error}
		</Alert>
	{/if}
	{#if live.error && follow}
		<Alert title="New lines aren't coming in" variant="warning">
			{live.error}
			{#snippet actions()}
				<Button
					onclick={() => streamUrl && void live.open(streamUrl)}
					variant="outline">Try again</Button
				>
			{/snippet}
		</Alert>
	{/if}

	<div
		class="border-border bg-side flex flex-col rounded-xl border py-3 font-mono text-xs leading-5"
		aria-label="Log lines"
		role="log"
	>
		{#each rows as row (row.key)}
			<div
				class="flex gap-6 px-5 py-1.5 max-md:flex-col max-md:gap-0 {row.error
					? 'text-bad'
					: 'text-text'}"
			>
				{#if row.time}
					<time
						class="text-text-subtle shrink-0"
						datetime={row.time}
						title={row.title}>{stamp(row.time)}</time
					>
				{/if}
				<div class="min-w-0"><AnsiLine line={row.text} /></div>
			</div>
		{/each}
		<div
			class="text-text-muted flex flex-wrap items-center gap-x-4 px-5 py-1.5 font-sans text-sm"
		>
			{#if footer}
				<span>{footer}</span>
			{/if}
			{#if live.connected && rows.length > 0}
				<button
					class="text-accent cursor-pointer font-semibold hover:underline"
					onclick={() => (held = held ? null : live.lines)}
					type="button">{held ? "Resume" : "Pause"}</button
				>
			{/if}
			{#if filters.paged}
				<a class="text-accent font-semibold hover:underline" href={hrefWith({})}
					>Newest lines</a
				>
			{/if}
			{#if history.page.nextCursor}
				<a
					class="text-accent font-semibold hover:underline"
					href={hrefWith({ before: history.page.nextCursor })}>Older lines</a
				>
			{/if}
		</div>
	</div>
</section>
