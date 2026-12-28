<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import {
		Link2,
		Play,
		RotateCw,
		Settings as SettingsIcon,
		Square,
		Trash2,
		Unlink,
		Wrench,
	} from "@lucide/svelte";
	import * as ContextMenu from "@zedensix/ui/context-menu";
	import type { Snippet } from "svelte";

	interface Service {
		containerId: string | null;
		desiredState: string;
		id: string;
		name: string;
		stackId: string | null;
	}

	interface LinkedService {
		id: string;
		keys: string[];
		name: string;
	}

	interface Props {
		/** What opens the menu, wrapped in a block. */
		children?: Snippet;
		/** What this service points at, offered under "Unlink from" when set. */
		links?: LinkedService[];
		onaction: (op: "delete" | "restart" | "start" | "stop", id: string) => void;
		ongroup: (service: Service) => void;
		onlink: (service: Service) => void;
		onungroup: (service: Service) => void;
		onunlink?: (service: Service, target: LinkedService) => void;
		/** The same, for an element that must carry the trigger itself, like a table row. */
		row?: Snippet<[Record<string, unknown>]>;
		service: Service;
	}

	const {
		service,
		children,
		links = [],
		onaction,
		onlink,
		ongroup,
		onungroup,
		onunlink,
		row,
	}: Props = $props();
</script>

<ContextMenu.Root>
	{#if row}
		<ContextMenu.Trigger>
			{#snippet child({ props })}{@render row(props)}{/snippet}
		</ContextMenu.Trigger>
	{:else}
		<ContextMenu.Trigger class="block h-full">
			{@render children?.()}
		</ContextMenu.Trigger>
	{/if}
	<ContextMenu.Content class="w-56">
		<ContextMenu.Item onSelect={() => onaction("restart", service.id)}>
			<RotateCw class="size-4" />
			Restart
		</ContextMenu.Item>
		{#if service.desiredState === "running"}
			<ContextMenu.Item onSelect={() => onaction("stop", service.id)}>
				<Square class="size-4" />
				Stop
			</ContextMenu.Item>
		{:else}
			<ContextMenu.Item
				disabled={!service.containerId}
				onSelect={() => onaction("start", service.id)}
			>
				<Play class="size-4" />
				Start
			</ContextMenu.Item>
		{/if}

		<ContextMenu.Separator />

		<ContextMenu.Item onSelect={() => onlink(service)}>
			<Link2 class="size-4" />
			Link to…
		</ContextMenu.Item>
		{#if onunlink && links.length > 0}
			<ContextMenu.Sub>
				<ContextMenu.SubTrigger>
					<Unlink class="size-4" />
					Unlink from
				</ContextMenu.SubTrigger>
				<ContextMenu.SubContent class="w-52">
					{#each links as target (target.id)}
						<ContextMenu.Item onSelect={() => onunlink(service, target)}>
							{target.name}
						</ContextMenu.Item>
					{/each}
				</ContextMenu.SubContent>
			</ContextMenu.Sub>
		{/if}
		<ContextMenu.Item onSelect={() => ongroup(service)}>
			<Wrench class="size-4" />
			{service.stackId ? "Move to stack…" : "Group into stack…"}
		</ContextMenu.Item>
		{#if service.stackId}
			<ContextMenu.Item onSelect={() => onungroup(service)}>
				<Wrench class="size-4" />
				Ungroup
			</ContextMenu.Item>
		{/if}

		<ContextMenu.Separator />

		<ContextMenu.Item
			onSelect={() => goto(`${resolve("services")}/${service.id}/settings`)}
			><SettingsIcon class="size-4" />Settings</ContextMenu.Item
		>

		<ContextMenu.Item
			onSelect={() => onaction("delete", service.id)}
			variant="destructive"
		>
			<Trash2 class="size-4" />
			Delete
		</ContextMenu.Item>
	</ContextMenu.Content>
</ContextMenu.Root>
