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
		Wrench,
	} from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import RowMenu from "#lib/components/table/row-menu.svelte";
	import type { ServiceAction } from "#lib/service/actions.js";

	interface Service {
		containerId: string | null;
		desiredState: string;
		id: string;
		name: string;
		stackId: string | null;
	}

	interface Props {
		onaction: (op: ServiceAction, id: string) => void;
		ongroup: (service: Service) => void;
		onlink: (service: Service) => void;
		onungroup: (service: Service) => void;
		service: Service;
	}

	const { onaction, ongroup, onlink, onungroup, service }: Props = $props();
</script>

<RowMenu label="Actions for {service.name}">
	<DropdownMenu.Item onSelect={() => onaction("restart", service.id)}>
		<RotateCw class="size-4" />
		Restart
	</DropdownMenu.Item>
	{#if service.desiredState === "running"}
		<DropdownMenu.Item onSelect={() => onaction("stop", service.id)}>
			<Square class="size-4" />
			Stop
		</DropdownMenu.Item>
	{:else}
		<DropdownMenu.Item
			disabled={!service.containerId}
			onSelect={() => onaction("start", service.id)}
		>
			<Play class="size-4" />
			Start
		</DropdownMenu.Item>
	{/if}

	<DropdownMenu.Separator />

	<DropdownMenu.Item onSelect={() => onlink(service)}>
		<Link2 class="size-4" />
		Link to…
	</DropdownMenu.Item>
	<DropdownMenu.Item onSelect={() => ongroup(service)}>
		<Wrench class="size-4" />
		{service.stackId ? "Move to stack…" : "Group into stack…"}
	</DropdownMenu.Item>
	{#if service.stackId}
		<DropdownMenu.Item onSelect={() => onungroup(service)}>
			<Wrench class="size-4" />
			Ungroup
		</DropdownMenu.Item>
	{/if}

	<DropdownMenu.Separator />

	<DropdownMenu.Item
		onSelect={() => goto(`${resolve("services")}/${service.id}/settings`)}
	>
		<SettingsIcon class="size-4" />
		Settings
	</DropdownMenu.Item>
	<DropdownMenu.Item
		onSelect={() => onaction("delete", service.id)}
		variant="destructive"
	>
		<Trash2 class="size-4" />
		Delete
	</DropdownMenu.Item>
</RowMenu>
