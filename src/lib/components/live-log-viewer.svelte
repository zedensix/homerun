<script lang="ts">
	import { resolve } from "$app/paths";
	import { ArrowDown, Loader2, Pause, Play, RefreshCw } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onDestroy, tick } from "svelte";

	import AnsiLine from "#lib/components/ansi-line.svelte";
	import State from "#lib/components/status/state.svelte";
	import { appendCapped } from "#lib/ui/log-buffer.js";

	// Extracted from the Logs tab (services/[serviceId]/logs/+page.svelte) so
	// the same live-streamed, ANSI-colored log panel can also be embedded
	// directly in the Overview tab : same "shared chrome" precedent as
	// form-styles.ts, just for a whole panel instead of class strings.
	const {
		serviceId,
		workloadId,
		heightClass = "h-[28rem]",
		logsUrl,
	}: {
		serviceId: string;
		/** The container or swarm service to stream from, null when there's nothing deployed : see $lib/service/state.ts. Never gated on health, a failed workload's logs are exactly what's wanted. */
		workloadId: string | null;
		heightClass?: string;
		/** Overrides the per-service stream, for a container that isn't one (see System Logs). */
		logsUrl?: string;
	} = $props();

	interface LogLine {
		id: number;
		text: string;
	}

	let lines = $state.raw<LogLine[]>([]);
	let connected = $state(false);
	let errored = $state(false);
	let errorMessage = $state("");
	let logEl = $state<HTMLElement | undefined>();
	let paused = $state(false);
	let following = $state(true);
	let held = $state.raw<LogLine[]>([]);
	let nextLineId = 0;
	let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
	let cancelled = false;

	/**
	 * Opens the container's log stream and appends complete lines as they arrive,
	 * keeping the panel scrolled to the bottom. Sets `errored` when the request
	 * fails or the stream breaks, unless the stream was cancelled deliberately.
	 */
	async function connect() {
		if (!workloadId) {
			return;
		}
		lines = [];
		held = [];
		paused = false;
		following = true;
		connected = false;
		errored = false;
		errorMessage = "";

		try {
			const res = await fetch(
				logsUrl ??
					resolve("/(protected)/services/[serviceId]/logs", { serviceId }),
			);
			if (!(res.ok && res.body)) {
				errorMessage = res.ok ? "" : (await res.text()).trim();
				errored = true;
				return;
			}
			connected = true;

			const decoder = new TextDecoder();
			reader = res.body.getReader();
			let buffer = "";

			while (!cancelled) {
				// oxlint-disable-next-line no-await-in-loop -- stream reads are inherently sequential
				const { done, value } = await reader.read();
				if (done) {
					break;
				}
				buffer += decoder.decode(value, { stream: true });
				const parts = buffer.split("\n");
				buffer = parts.pop() ?? "";
				const arrived = parts.map((text) => ({ id: nextLineId++, text }));
				if (arrived.length > 0 && paused) {
					held = appendCapped(held, arrived);
				} else if (arrived.length > 0) {
					lines = appendCapped(lines, arrived);
					if (following) {
						// oxlint-disable-next-line no-await-in-loop -- each chunk renders before the next is read
						await tick();
						logEl?.scrollTo({ top: logEl.scrollHeight });
					}
				}
			}
		} catch {
			if (!cancelled) {
				errored = true;
			}
		} finally {
			connected = false;
		}
	}

	// Reconnects whenever the service (or its workload) changes, not just on
	// mount. Navigating between two services keeps this component instance
	// alive — SvelteKit reuses it across the same route — so a mount-only
	// connect left the previous container's stream running under the new
	// service's page, which is what "clicking a linked service doesn't refresh
	// the logs" was.
	$effect(() => {
		const target = `${serviceId}:${workloadId ?? ""}`;
		void target;
		cancelled = true;
		reader?.cancel();
		reader = undefined;
		cancelled = false;
		void connect();

		return () => {
			cancelled = true;
			reader?.cancel();
		};
	});

	onDestroy(() => {
		cancelled = true;
		reader?.cancel();
	});

	function reconnect() {
		cancelled = false;
		void connect();
	}

	/** Scrolls to the newest line and keeps following the stream from there. */
	async function jumpToLatest() {
		following = true;
		await tick();
		logEl?.scrollTo({ top: logEl.scrollHeight });
	}

	/** Freezes the panel on what's shown, or appends the lines held meanwhile (the newest few thousand) and follows again. */
	function togglePause() {
		if (!paused) {
			paused = true;
			return;
		}
		lines = appendCapped(lines, held);
		held = [];
		paused = false;
		void jumpToLatest();
	}

	/** Follows new output only while the panel is scrolled to the bottom, so scrolling up holds its place. */
	function trackScroll() {
		if (!logEl) {
			return;
		}
		following = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 24;
	}
</script>

<section class="flex flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-3.5">
			<h2 class="section-title">Logs</h2>
			{#if connected && paused}
				<State
					label={held.length > 0 ? `Paused, ${held.length} new` : "Paused"}
					tone="busy"
				/>
			{:else if connected}
				<State label="Live" tone="ok" />
			{/if}
		</div>
		<div class="flex items-center gap-1">
			<Button
				aria-pressed={paused}
				disabled={!(connected || paused)}
				onclick={togglePause}
				variant="ghost"
			>
				{#if paused}
					<Play class="size-4" />
					Resume
				{:else}
					<Pause class="size-4" />
					Pause
				{/if}
			</Button>
			<Button disabled={!workloadId} onclick={reconnect} variant="ghost">
				<RefreshCw class="size-4" />
				Reconnect
			</Button>
		</div>
	</div>

	<div class="relative">
		<div
			class="{heightClass} overflow-y-auto log-output"
			onscroll={trackScroll}
			bind:this={logEl}
		>
			{#if !workloadId}
				<p class="text-text-subtle">This service hasn't been deployed yet.</p>
			{:else if errored}
				<p class="text-bad">
					Couldn't connect to the log stream{errorMessage
						? `: ${errorMessage}`
						: ". Try Reconnect."}
				</p>
			{:else if lines.length === 0}
				<p class="flex items-center gap-2 text-text-subtle">
					<Loader2 class="size-3.5 animate-spin" />
					Waiting for output…
				</p>
			{:else}
				{#each lines as line (line.id)}
					<AnsiLine line={line.text} />
				{/each}
			{/if}
		</div>
		{#if !following && lines.length > 0}
			<Button
				class="absolute right-4 bottom-4"
				onclick={jumpToLatest}
				variant="outline"
			>
				<ArrowDown class="size-4" />
				Jump to latest
			</Button>
		{/if}
	</div>
</section>
