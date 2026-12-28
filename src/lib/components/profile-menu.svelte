<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import {
		ChevronsUpDown,
		LogOut,
		SlidersHorizontal,
		Sparkles,
		UserCircle,
	} from "@lucide/svelte";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";

	import {
		handleSignOut,
		handleSwitchMode,
	} from "#lib/auth/account-actions.js";
	import { UI_MODE_LABELS, type UiMode } from "#lib/ui/mode.js";

	interface ProfileUser {
		email?: string | null;
		image?: string | null;
		name?: string | null;
	}

	const { uiMode, user }: { uiMode: UiMode; user: ProfileUser | undefined } =
		$props();

	const otherMode = $derived<UiMode>(
		uiMode === "simple" ? "advanced" : "simple",
	);

	const userInitial = $derived(user?.name?.[0]?.toUpperCase() ?? "?");
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<button
				{...props}
				aria-label="Account menu"
				class="hover:bg-surface-2 flex h-11 w-full items-center gap-2.5 rounded-md px-2.5 text-left font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				type="button"
			>
				{#if user?.image}
					<img
						alt=""
						class="size-7 shrink-0 rounded-full object-cover"
						src={user.image}
					/>
				{:else}
					<span
						class="bg-surface-3 text-text flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
						>{userInitial}</span
					>
				{/if}
				<span class="min-w-0 flex-1 truncate">{user?.name}</span>
				<ChevronsUpDown class="text-text-subtle size-3.5 shrink-0" />
			</button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="start" class="w-56" side="top">
		<DropdownMenu.Label class="font-normal">
			<p class="text-text truncate text-sm font-semibold">{user?.name}</p>
			<p class="text-text-muted truncate text-xs">{user?.email}</p>
		</DropdownMenu.Label>
		<DropdownMenu.Separator />
		<DropdownMenu.Item onSelect={() => goto(resolve("profile"))}
			><UserCircle class="size-4" />Account settings</DropdownMenu.Item
		>
		<DropdownMenu.Item onSelect={() => handleSwitchMode(otherMode)}>
			{#if otherMode === "simple"}
				<Sparkles class="size-4" />
			{:else}
				<SlidersHorizontal class="size-4" />
			{/if}
			Switch to {UI_MODE_LABELS[otherMode].toLowerCase()} mode
		</DropdownMenu.Item>
		<DropdownMenu.Separator />
		<DropdownMenu.Item onSelect={handleSignOut} variant="destructive">
			<LogOut class="size-4" />
			Sign out
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
