<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import * as Select from "@zedensix/ui/select";
	import { onMount } from "svelte";

	import LogExplorer from "#lib/components/log/explorer.svelte";
	import PageHeader from "#lib/components/page/header.svelte";
	import { title } from "#lib/store/title.js";

	const { data } = $props();

	onMount(() => title.set(`${data.system} · Log history`));

	const systems = $derived(
		data.systems.includes(data.system)
			? data.systems
			: [data.system, ...data.systems],
	);

	/** Opens another container's history, keeping no filter of this one. */
	function open(system: string) {
		if (system !== data.system) {
			void goto(
				resolve("/(protected)/system-logs/history/[system]", { system }),
			);
		}
	}
</script>

<div class="page">
	<PageHeader title={data.system} />

	<LogExplorer
		downloadHref={resolve(
			"/(protected)/system-logs/history/[system]/download",
			{
				system: data.system,
			},
		)}
		history={data.history}
		instanceLabel="Container"
	>
		{#snippet picker()}
			<Select.Root type="single" value={data.system} onValueChange={open}>
				<Select.Trigger class="w-full sm:w-56" aria-label="Container">
					<span class="truncate">{data.system}</span>
				</Select.Trigger>
				<Select.Content>
					{#each systems as name (name)}
						<Select.Item label={name} value={name} />
					{/each}
				</Select.Content>
			</Select.Root>
		{/snippet}
	</LogExplorer>
</div>
