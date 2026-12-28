<script lang="ts">
	import { framePath } from "#lib/error-tracking/display.js";
	import type {
		StoredException,
		StoredFrame,
	} from "#lib/error-tracking/event.js";

	import LinkedText from "./linked-text.svelte";

	interface Props {
		exceptions: StoredException[];
		/** Repository links by `exception:frame` index. */
		links: Record<string, string>;
	}

	const { exceptions, links }: Props = $props();

	interface FrameGroup {
		collapsed: boolean;
		frames: { frame: StoredFrame; index: number }[];
	}

	const frames = $derived(exceptions.flatMap((exception) => exception.frames));
	const anyInApp = $derived(frames.some((frame) => frame.inApp));
	const allInApp = $derived(frames.every((frame) => frame.inApp));

	/** The frames newest first, with each run of library frames folded into one group. */
	function groupFrames(stack: StoredFrame[]): FrameGroup[] {
		const hasOwn = stack.some((frame) => frame.inApp);
		const groups: FrameGroup[] = [];
		for (let index = stack.length - 1; index >= 0; index -= 1) {
			const frame = stack[index];
			const collapsed = hasOwn && !frame.inApp;
			const last = groups.at(-1);
			if (last && last.collapsed && collapsed) {
				last.frames.push({ frame, index });
			} else {
				groups.push({ collapsed, frames: [{ frame, index }] });
			}
		}
		return groups;
	}

	/** The source lines around a frame's own, numbered when the frame says where it is. */
	function sourceLines(frame: StoredFrame) {
		const first = frame.lineno ? frame.lineno - frame.preContext.length : null;
		return [
			...frame.preContext,
			frame.contextLine ?? "",
			...frame.postContext,
		].map((text, i) => ({
			current: i === frame.preContext.length,
			number: first === null ? "" : first + i,
			text,
		}));
	}
</script>

{#snippet frameRow(exceptionIndex: number, frame: StoredFrame, index: number)}
	{const link = $derived(links[`${exceptionIndex}:${index}`])}
	{const path = $derived(framePath(frame))}
	<li class="border-border border-b py-3">
		<div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
			<span
				class="font-mono text-[0.8125rem] break-all {frame.inApp && !allInApp
					? 'text-accent'
					: 'text-text'}">{frame.function ?? "<anonymous>"}</span
			>
			<span
				class="text-text-muted min-w-0 flex-1 font-mono text-[0.8125rem] break-all"
				title={path.full}
				><span class="text-text-subtle">{path.dir}</span
				>{path.base}{path.line}</span
			>
			{#if link}
				<a
					class="text-accent font-semibold hover:underline"
					href={link}
					rel="noopener noreferrer"
					target="_blank">See code</a
				>
			{/if}
		</div>
		{#if frame.contextLine !== null && (frame.inApp || !anyInApp)}
			<pre
				class="bg-side border-border mt-3 overflow-x-auto rounded-xl border py-3 font-mono text-[0.8125rem] leading-5">{#each sourceLines(frame) as line, i (i)}<span
					class="block px-4 {line.current
						? 'bg-bad/10 text-text'
						: 'text-text-muted'}"
					><span class="text-text-subtle inline-block w-10 select-none"
						>{line.number}</span
					>{line.text}</span
				>{/each}</pre>
		{/if}
	</li>
{/snippet}

{#each exceptions
	.map((exception, index) => ({ exception, index }))
	.toReversed() as { exception, index } (index)}
	<div class="flex min-w-0 flex-col gap-3">
		<div>
			<p class="text-text font-semibold wrap-anywhere">
				{exception.type ?? "Error"}
			</p>
			{#if exception.value}
				<p class="text-text-muted wrap-anywhere whitespace-pre-wrap">
					<LinkedText text={exception.value} />
				</p>
			{/if}
			{#if exception.handled === false}
				<p class="text-text-subtle text-xs">Nothing caught it.</p>
			{/if}
		</div>
		{#if exception.frames.length > 0}
			<ol class="border-border border-t">
				{#each groupFrames(exception.frames) as group, i (i)}
					{#if group.collapsed}
						<li>
							<details class="group">
								<summary
									class="text-text-muted border-border hover:text-text cursor-pointer border-b py-3"
								>
									{group.frames.length} library {group.frames.length === 1
										? "call"
										: "calls"}
								</summary>
								<ol class="pl-4">
									{#each group.frames as { frame, index: frameIndex } (frameIndex)}
										{@render frameRow(index, frame, frameIndex)}
									{/each}
								</ol>
							</details>
						</li>
					{:else}
						{#each group.frames as { frame, index: frameIndex } (frameIndex)}
							{@render frameRow(index, frame, frameIndex)}
						{/each}
					{/if}
				{/each}
			</ol>
		{/if}
	</div>
{/each}
