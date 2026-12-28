<script lang="ts">
	import { ChevronDown, ChevronRight } from "@lucide/svelte";

	import { BUILD_METHOD_LABELS } from "#lib/build/methods.js";
	import Fact from "#lib/components/delivery/fact.svelte";
	import {
		type DetectedConfig,
		detectedFrom,
		hasDetected,
	} from "#lib/image/config.js";
	import {
		detectRepoConfig,
		inspectImageConfig,
	} from "#lib/remote/image-check.remote.js";

	import type { ServiceDraft } from "./draft.svelte";

	const DEBOUNCE_MS = 600;

	const { draft }: { draft: ServiceDraft } = $props();

	let loading = $state(false);
	let open = $state(false);

	/** The lookup the current form state calls for, or null when there's nothing to inspect. */
	function lookup(): (() => Promise<DetectedConfig | null>) | null {
		if (draft.buildSource === "image") {
			const { image, registryUrl, registryUsername, tag } = draft;
			return image.trim()
				? () =>
						inspectImageConfig({ image, registryUrl, registryUsername, tag })
				: null;
		}
		if (!(draft.gitUrl.trim() && draft.gitRef.trim())) {
			return null;
		}
		const args = {
			context: draft.gitBuildContext,
			dockerfilePath: draft.gitDockerfilePath,
			gitUrl: draft.gitUrl,
			method: draft.gitBuildMethod,
			ref: draft.gitRef,
		};
		return () => detectRepoConfig(args);
	}

	$effect(() => {
		const run = lookup();
		if (!run) {
			draft.detected = null;
			loading = false;
			return;
		}
		let cancelled = false;
		const timer = setTimeout(async () => {
			loading = true;
			const result = await run().catch(() => null);
			if (!cancelled) {
				draft.detected = result;
				loading = false;
			}
		}, DEBOUNCE_MS);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	});

	const facts = $derived.by(() => {
		const { detected } = draft;
		if (!hasDetected(detected)) {
			return [];
		}
		const rows: { label: string; value: string }[] = [];
		if (detected.runtime) {
			rows.push({ label: "Runtime", value: detected.runtime });
		}
		if (detected.build) {
			rows.push({
				label: "Build",
				value: `${BUILD_METHOD_LABELS[detected.build.method]} (${detected.build.reason})`,
			});
		}
		if (detected.prefill.name) {
			rows.push({ label: "Name", value: detected.prefill.name });
		}
		if (detected.ports.length > 0) {
			rows.push({
				label: "Ports",
				value: detected.ports.map((p) => `${p.port}/${p.protocol}`).join(", "),
			});
		}
		if (detected.volumes.length > 0) {
			rows.push({ label: "Volumes", value: detected.volumes.join(", ") });
		}
		const envKeys = Object.keys(detected.env);
		if (envKeys.length > 0) {
			rows.push({ label: "Env", value: envKeys.join(", ") });
		}
		if (detected.healthcheck) {
			rows.push({
				label: "Healthcheck",
				value:
					detected.healthcheck === "NONE" ? "disabled" : detected.healthcheck,
			});
		}
		if (detected.user) {
			rows.push({ label: "User", value: detected.user });
		}
		if (detected.workdir) {
			rows.push({ label: "Workdir", value: detected.workdir });
		}
		if (detected.entrypoint) {
			rows.push({ label: "Entrypoint", value: detected.entrypoint.join(" ") });
		}
		if (detected.command) {
			rows.push({ label: "Command", value: detected.command.join(" ") });
		}
		if (detected.manifest?.keys.length) {
			rows.push({
				label: "On deploy",
				value: detected.manifest.keys.join(", "),
			});
		}
		return rows;
	});
	const Chevron = $derived(open ? ChevronDown : ChevronRight);
</script>

{#if loading && !draft.detected}
	<p class="text-text-subtle text-xs">
		{draft.buildSource === "image"
			? "Reading the image…"
			: "Reading the repository…"}
	</p>
{:else if draft.detected && facts.length > 0}
	{const detected = $derived(draft.detected)}
	<div class="flex flex-col gap-1">
		<button
			class="text-text-muted hover:text-text flex items-center gap-1.5 self-start text-left text-xs font-semibold"
			aria-expanded={open}
			onclick={() => {
				open = !open;
			}}
			type="button"
		>
			<Chevron class="size-3.5 shrink-0" />
			Filled in from {detectedFrom(detected)}
		</button>
		{#if detected.manifest?.errors.length}
			<div class="text-warn text-xs">
				{detected.manifest.path} isn't valid, so deploys will fail until it's fixed:
				<ul class="ml-4 list-disc">
					{#each detected.manifest.errors as problem (problem)}
						<li>{problem}</li>
					{/each}
				</ul>
			</div>
		{/if}
		{#if open}
			<dl>
				{#each facts as fact (fact.label)}
					<Fact label={fact.label}>
						<span class="font-mono text-xs wrap-anywhere">{fact.value}</span>
					</Fact>
				{/each}
			</dl>
			{#if detected.manifest}
				<p class="text-text-subtle text-xs">
					{detected.manifest.path} is read again on every deploy and wins for the
					keys it sets.
				</p>
			{/if}
		{/if}
	</div>
{/if}
