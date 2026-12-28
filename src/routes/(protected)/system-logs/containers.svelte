<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import { tick } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import LiveLogViewer from "#lib/components/live-log-viewer.svelte";
	import State from "#lib/components/status/state.svelte";
	import TableFrame from "#lib/components/table/frame.svelte";
	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { InfraContainer } from "#lib/services/docker/core-services.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		containers: InfraContainer[];
		traefikId: string | null;
	}

	const { containers, traefikId }: Props = $props();

	type TraefikAction = "restartTraefik" | "updateTraefik";

	const COPY: Record<
		TraefikAction,
		{
			confirmLabel: string;
			description: string;
			done: string;
			error: string;
			loading: string;
			title: string;
		}
	> = {
		restartTraefik: {
			confirmLabel: "Restart",
			description:
				"Every deployed service routed through it will be briefly unreachable while it comes back up.",
			done: "Traefik restarted.",
			error: "Couldn't restart Traefik.",
			loading: "Restarting Traefik",
			title: "Restart Traefik?",
		},
		updateTraefik: {
			confirmLabel: "Update",
			description:
				"If a newer image is available, the container is recreated with it: brief downtime for every routed service, and no automatic rollback if it fails to start.",
			done: "Traefik updated.",
			error: "Couldn't update Traefik.",
			loading: "Updating Traefik",
			title: "Update Traefik?",
		},
	};

	let openId = $state<string | null>(null);
	let picked = $state<TraefikAction>("restartTraefik");
	let confirmOpen = $state(false);
	let working = $state(false);
	let form = $state<HTMLFormElement>();

	function request(action: TraefikAction) {
		picked = action;
		confirmOpen = true;
	}

	async function submit() {
		await tick();
		form?.requestSubmit();
	}

	function toggle(id: string) {
		openId = openId === id ? null : id;
	}
</script>

<form
	action="?/{picked}"
	bind:this={form}
	class="hidden"
	method="POST"
	{@attach enhanced((input) => {
		const copy = COPY[picked];
		return enhanceToast({
			error: copy.error,
			loading: copy.loading,
			onSettled: () => {
				working = false;
			},
			onStart: () => {
				working = true;
			},
			success: (data) =>
				(data as { message?: string } | undefined)?.message ?? copy.done,
		})(input);
	})}
></form>

<TableFrame label="Homerun's own containers" minWidth="34rem">
	<thead>
		<tr>
			<th class="w-[26%]">Container</th>
			<th class="w-[46%]">Image</th>
			<th class="w-[18%]">Status</th>
			<th class="w-[10%]"><span class="sr-only">Actions</span></th>
		</tr>
	</thead>
	<tbody>
		{#each containers as container (container.id)}
			{const name = $derived(container.service || container.name)}
			<tr data-row data-selected={openId === container.id || undefined}>
				<th scope="row">
					<button
						class="text-text text-left font-semibold wrap-anywhere"
						aria-expanded={openId === container.id}
						onclick={() => toggle(container.id)}
						type="button">{name}</button
					>
				</th>
				<td class="font-mono text-xs wrap-anywhere">{container.image}</td>
				<td>
					<State
						label={container.state === "running"
							? "Running"
							: container.state.charAt(0).toUpperCase() +
								container.state.slice(1)}
						tone={container.state === "running" ? "ok" : "off"}
					/>
				</td>
				<td class="text-right">
					<RowMenu label="Actions for {name}">
						<DropdownMenu.Item onclick={() => toggle(container.id)}
							>{openId === container.id
								? "Hide live log"
								: "Live log"}</DropdownMenu.Item
						>
						<DropdownMenu.Item
							onclick={() =>
								goto(
									resolve("/(protected)/system-logs/history/[system]", {
										system: name,
									}),
								)}>Log history</DropdownMenu.Item
						>
						{#if container.id === traefikId}
							<DropdownMenu.Separator />
							<DropdownMenu.Item
								disabled={working}
								onclick={() => request("restartTraefik")}
								>Restart</DropdownMenu.Item
							>
							<DropdownMenu.Item
								disabled={working}
								onclick={() => request("updateTraefik")}
								>Update</DropdownMenu.Item
							>
						{/if}
					</RowMenu>
				</td>
			</tr>
			{#if openId === container.id}
				<tr>
					<td colspan="4">
						<LiveLogViewer
							heightClass="h-96"
							logsUrl="{resolve('system-logs')}/containers/{container.id}/logs"
							serviceId={container.id}
							workloadId={container.id}
						/>
					</td>
				</tr>
			{/if}
		{/each}
	</tbody>
</TableFrame>

<ConfirmDialog
	bind:open={confirmOpen}
	confirmLabel={COPY[picked].confirmLabel}
	description={COPY[picked].description}
	destructive={false}
	onConfirm={submit}
	title={COPY[picked].title}
/>
