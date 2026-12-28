<script lang="ts" module>
	/** `ok` runs, `busy` is in progress or needs a look, `off` is stopped or replaced, `bad` failed. */
	export type StateTone = "bad" | "busy" | "off" | "ok";
</script>

<script lang="ts">
	import { CircleAlert } from "@lucide/svelte";

	interface Props {
		class?: string;
		label: string;
		title?: string;
		tone: StateTone;
	}

	const { class: className = "", label, title, tone }: Props = $props();

	const TEXT: Record<StateTone, string> = {
		bad: "text-bad",
		busy: "text-text",
		off: "text-text-muted",
		ok: "text-text-muted",
	};
	const DOT: Record<Exclude<StateTone, "bad">, string> = {
		busy: "bg-warn",
		off: "border-[1.5px] border-text-subtle",
		ok: "bg-ok",
	};
</script>

<span
	class="inline-flex shrink-0 items-center gap-2 font-medium whitespace-nowrap {TEXT[
		tone
	]} {className}"
	data-tone={tone}
	{title}
>
	{#if tone === "bad"}
		<CircleAlert class="size-3.5 shrink-0" />
	{:else}
		<span class="mx-0.75 size-2 shrink-0 rounded-full {DOT[tone]}"></span>
	{/if}
	{label}
</span>
