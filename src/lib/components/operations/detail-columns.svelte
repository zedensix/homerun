<script lang="ts">
	import type { Snippet } from "svelte";

	import PageSection from "#lib/components/page/section.svelte";

	import Facts, { type Fact } from "./facts.svelte";

	interface Props {
		children: Snippet;
		facts: Fact[];
		title?: string;
	}

	const { children, facts, title = "Details" }: Props = $props();
</script>

<div class="flex flex-wrap gap-x-16 gap-y-10">
	<div class="flex min-w-0 flex-[999_1_420px] flex-col gap-10">
		{@render children()}
	</div>
	<div class="min-w-0 flex-[1_1_280px]">
		<PageSection class="gap-2" {title}>
			<Facts {facts} />
		</PageSection>
	</div>
</div>
