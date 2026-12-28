<script lang="ts">
	import { Ellipsis } from "@lucide/svelte";
	import { Button } from "@zedensix/ui/button";
	import * as DropdownMenu from "@zedensix/ui/dropdown-menu";
	import type { Snippet } from "svelte";

	interface Props {
		/** `DropdownMenu.Item`s. */
		children: Snippet;
		class?: string;
		disabled?: boolean;
		label: string;
	}

	const { children, class: className = "", disabled, label }: Props = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				class="text-text-muted relative z-10 ml-auto flex {className}"
				aria-label={label}
				{disabled}
				size="icon"
				variant="ghost"
			>
				<Ellipsis class="size-4" />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-52">
		{@render children()}
	</DropdownMenu.Content>
</DropdownMenu.Root>
