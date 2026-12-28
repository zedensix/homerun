<script lang="ts">
	import { AlertTriangle } from "@lucide/svelte";

	import {
		checkImage,
		type ImageCheck,
	} from "#lib/remote/image-check.remote.js";

	const DEBOUNCE_MS = 600;

	const {
		image,
		registryUrl = "",
		registryUsername = "",
		tag,
	}: {
		image: string;
		registryUrl?: string;
		registryUsername?: string;
		tag: string;
	} = $props();

	let result = $state<ImageCheck | null>(null);

	$effect(() => {
		const args = { image, registryUrl, registryUsername, tag };
		if (!args.image.trim()) {
			result = null;
			return;
		}
		const timer = setTimeout(async () => {
			try {
				result = await checkImage(args);
			} catch {
				result = null;
			}
		}, DEBOUNCE_MS);
		return () => clearTimeout(timer);
	});
</script>

{#if result?.checked && !result.exists}
	<div
		class="flex items-start gap-2 rounded-md border-warn/30 bg-warn/5 text-warn border p-3 text-xs"
	>
		<AlertTriangle class="mt-0.5 size-3.5 shrink-0" />
		<span>
			<strong>{image}:{tag}</strong>
			wasn't found in its registry. You can still save : this doesn't block deploying,
			in case you're still preparing the image.
		</span>
	</div>
{/if}
