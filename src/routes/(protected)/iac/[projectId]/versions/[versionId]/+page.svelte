<script lang="ts">
	import { resolve } from "$app/paths";
	import { ArrowLeft } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import { onMount } from "svelte";

	import PageSection from "#lib/components/page/section.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set(`${data.project.name}, serial ${data.diff.serial}`));

	const groups = $derived(
		[
			{ addresses: data.diff.diff.added, label: "Added", tone: "text-ok" },
			{
				addresses: data.diff.diff.changed,
				label: "Changed",
				tone: "text-warn",
			},
			{ addresses: data.diff.diff.removed, label: "Removed", tone: "text-bad" },
		].filter((group) => group.addresses.length > 0),
	);
</script>

<PageSection
	action={back}
	description={data.diff.previousSerial === null
		? "The first version: everything in it is new."
		: `Compared with serial ${data.diff.previousSerial}.`}
	title="Serial {data.diff.serial}"
>
	{#each groups as group (group.label)}
		<div>
			<h3 class="font-semibold {group.tone}">
				{group.label}, {group.addresses.length}
			</h3>
			<ul>
				{#each group.addresses as address (address)}
					<li
						class="border-border text-text border-b py-2.5 font-mono text-[0.8125rem] wrap-anywhere"
					>
						{address}
					</li>
				{/each}
			</ul>
		</div>
	{:else}
		<p class="text-text-muted">
			No resource changed, only outputs or metadata did.
		</p>
	{/each}
</PageSection>

{#snippet back()}
	<Button
		href={resolve("/(protected)/iac/[projectId]", {
			projectId: data.project.id,
		})}
		variant="outline"
	>
		<ArrowLeft class="size-4" />
		All versions
	</Button>
{/snippet}
