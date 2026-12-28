<script lang="ts">
	import { resolve } from "$app/paths";
	import { ExternalLink, Play, RotateCw, Square } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { tick } from "svelte";

	import RowMenu from "#lib/components/table/row-menu.svelte";
	import { workstationStatus } from "#lib/remote/workstations.remote.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";
	import { isWorkstationBusy } from "#lib/workstation/index.js";

	const { id, name }: { id: string; name: string } = $props();

	const status = $derived(workstationStatus(id));
	const machineState = $derived(status.current?.status.state ?? null);
	const url = $derived(status.current?.url ?? null);
	const busy = $derived(
		machineState !== null && isWorkstationBusy(machineState),
	);
	const up = $derived(busy || machineState === "running");

	const page = $derived(
		resolve("/(protected)/workstations/[workstationId]", { workstationId: id }),
	);

	const TOASTS = {
		start: {
			error: "Couldn't start the workstation.",
			loading: "Starting the workstation",
			success: "Workstation starting.",
		},
		stop: {
			error: "Couldn't stop the workstation.",
			loading: "Stopping the workstation",
			success: "Workstation stopped.",
		},
	};

	let action = $state<"start" | "stop">("start");
	let pending = $state(false);
	let form = $state<HTMLFormElement>();

	async function run(kind: "start" | "stop") {
		action = kind;
		await tick();
		form?.requestSubmit();
	}
</script>

{#if up}
	<RowMenu class="ml-0" label="Actions for {name}">
		<DropdownMenu.Item disabled={pending || busy} onSelect={() => run("start")}>
			<RotateCw class="size-4" />Recreate
		</DropdownMenu.Item>
		<DropdownMenu.Item disabled={pending} onSelect={() => run("stop")}>
			<Square class="size-4" />Stop
		</DropdownMenu.Item>
	</RowMenu>
{/if}
{#if url}
	<Button href={url} rel="noopener" target="_blank"
		><ExternalLink class="size-4" />Open</Button
	>
{:else}
	<Button disabled={pending || busy} onclick={() => run("start")}
		><Play class="size-4" />{machineState === "running"
			? "Recreate"
			: "Start"}</Button
	>
{/if}

<form
	bind:this={form}
	class="hidden"
	action="{page}?/{action}"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			...TOASTS[action],
			onComplete: () => status.refresh(),
			onSettled: () => {
				pending = false;
			},
			onStart: () => {
				pending = true;
			},
		}),
	)}
></form>
