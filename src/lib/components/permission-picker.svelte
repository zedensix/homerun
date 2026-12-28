<script lang="ts">
	import { Button } from "@zedensix/ui/button";

	import {
		allPermissions,
		can,
		intersectPermissions,
		PERMISSION_AREAS,
		PERMISSION_PRESETS,
		type PermissionArea,
		type PermissionLevel,
		type Permissions,
		samePermissions,
	} from "#lib/auth/permissions.js";

	interface Props {
		disabled?: boolean;
		grantable?: Permissions;
		value: Permissions;
	}

	let {
		disabled = false,
		grantable = allPermissions("write"),
		value = $bindable(),
	}: Props = $props();

	const LEVELS: {
		label: string;
		level: PermissionLevel | "none";
	}[] = [
		{ label: "None", level: "none" },
		{ label: "Read", level: "read" },
		{ label: "Write", level: "write" },
	];

	const areas = $derived(
		PERMISSION_AREAS.filter((area) => can(grantable, area.key)),
	);

	function select(area: PermissionArea, level: PermissionLevel | "none") {
		const next = { ...value };
		if (level === "none") {
			delete next[area];
		} else {
			next[area] = level;
		}
		value = next;
	}

	const presets = $derived(
		PERMISSION_PRESETS.map((preset) => ({
			...preset,
			permissions: intersectPermissions(preset.permissions, grantable),
		})).filter((preset) => Object.keys(preset.permissions).length > 0),
	);

	function selectable(area: PermissionArea, level: PermissionLevel | "none") {
		return level === "none" || can(grantable, area, level);
	}
</script>

{#each areas as area (area.key)}
	<input
		name="permission.{area.key}"
		type="hidden"
		value={value[area.key] ?? "none"}
	/>
{/each}

<div class="flex flex-col gap-3">
	<div class="flex flex-wrap items-center gap-2">
		{#each presets as preset (preset.id)}
			{const active = $derived(samePermissions(value, preset.permissions))}
			<Button
				class={active ? "bg-surface-2" : ""}
				aria-pressed={active}
				{disabled}
				onclick={() => {
					value = { ...preset.permissions };
				}}
				size="sm"
				title={preset.description}
				type="button"
				variant="outline"
			>
				{preset.label}
			</Button>
		{/each}
		<Button
			{disabled}
			onclick={() => {
				value = {};
			}}
			size="sm"
			type="button"
			variant="ghost"
		>
			Clear
		</Button>
	</div>
	<div class="border-border divide-border divide-y border-y">
		{#each areas as area (area.key)}
			{const current = $derived(value[area.key] ?? "none")}
			<div
				class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3"
			>
				<div class="flex min-w-0 flex-1 basis-60 flex-col gap-0.5">
					<span class="text-text font-semibold">{area.label}</span>
					<span class="text-text-subtle text-xs">{area.description}</span>
				</div>
				<div
					class="border-border-light flex shrink-0 gap-0.5 rounded-md border p-0.5"
					aria-label="{area.label} access"
					role="radiogroup"
				>
					{#each LEVELS as option (option.level)}
						{const picked = $derived(current === option.level)}
						<button
							class="h-7.5 rounded-sm px-2.5 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 {picked
								? 'bg-surface-3 text-text font-bold'
								: 'text-text-muted hover:text-text font-medium'}"
							aria-checked={picked}
							disabled={disabled || !selectable(area.key, option.level)}
							onclick={() => select(area.key, option.level)}
							role="radio"
							type="button">{option.label}</button
						>
					{/each}
				</div>
			</div>
		{/each}
	</div>
</div>
