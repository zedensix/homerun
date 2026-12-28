<script lang="ts">
	import { Input } from "@zedensix/ui/input";

	import { labelClass } from "#lib/components/form-styles.js";
	import ResponsiveDialog from "#lib/components/responsive-dialog.svelte";
	import {
		isPinnableTag,
		parseVersionTag,
		type PinCandidates,
	} from "#lib/image/versions.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	const { image }: { image: string } = $props();

	let candidates = $state<PinCandidates | null>(null);
	let dialogOpen = $state(false);
	let choice = $state("");
	let localTag = $state("");
	let pinForm = $state<HTMLFormElement | null>(null);

	const shortDigest = $derived(
		candidates?.digest?.replace("sha256:", "").slice(0, 12) ?? null,
	);

	/** Opens the dialog on the tags the running image was found under. */
	export function show(found: PinCandidates) {
		candidates = found;
		localTag = found.suggestion;
		choice = found.matches.find(isPinnableTag) ?? "local";
		dialogOpen = true;
	}
</script>

<form
	bind:this={pinForm}
	id="pin-version"
	action="?/pin"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			loading: "Pinning",
			onSuccess: () => {
				dialogOpen = false;
			},
			success: (data) => `Pinned to :${String(data?.tag ?? "")}.`,
		}),
	)}
></form>

<ResponsiveDialog
	description={candidates?.matches.length
		? "The running image is published under these tags. Pick one to pin to."
		: `No published tag points at the running image${shortDigest ? ` (${shortDigest})` : ""}. Tag it on this host instead?`}
	onsubmit={() => pinForm?.requestSubmit()}
	size="sm"
	submitDisabled={choice === "" ||
		(choice === "local" && localTag.trim() === "")}
	submitLabel="Pin"
	title="Pin version"
	bind:open={dialogOpen}
>
	<div class="space-y-3">
		{#if candidates?.matches.length}
			{#each candidates.matches as match (match)}
				<label class="flex items-center gap-2">
					<input
						form="pin-version"
						name="choice"
						type="radio"
						value={match}
						bind:group={choice}
					/>
					<code class="font-mono">{image}:{match}</code>
					{#if !isPinnableTag(match)}
						<span class="text-text-muted text-xs">moves, not a real pin</span>
					{/if}
				</label>
			{/each}
			<label class="flex items-center gap-2">
				<input
					form="pin-version"
					name="choice"
					type="radio"
					value="local"
					bind:group={choice}
				/>
				None of these, tag it on this host
			</label>
		{:else}
			<input form="pin-version" name="choice" type="hidden" value="local" />
		{/if}
		{#if choice === "local"}
			<div>
				<label class={labelClass} for="localTag">Tag</label>
				<Input
					id="localTag"
					form="pin-version"
					name="localTag"
					type="text"
					bind:value={localTag}
				/>
				{#if localTag.trim() && !parseVersionTag(localTag.trim())}
					<p class="mt-1.5 text-xs text-warn">
						This tag has no version in it, so update checks can't tell when a
						release catches up. Start it with the version the build is ahead of,
						like <code class="font-mono">1.26.0-dev</code>.
					</p>
				{/if}
				<p class="text-text-subtle mt-1.5 text-xs">
					The running image is tagged <code class="font-mono"
						>{image}:{localTag || "…"}</code
					>
					on this host only, and the pull policy moves to "If missing" so deploys
					don't look for it on the registry. Start the tag with the version it's ahead
					of (<code class="font-mono">1.25.0-dev</code>) and update checks will
					spot that release.
				</p>
			</div>
		{/if}
	</div>
</ResponsiveDialog>
