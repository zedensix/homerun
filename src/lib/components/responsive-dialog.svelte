<script lang="ts" module>
	import type { ButtonVariant } from "@zedensix/ui/button";

	export type DialogSize = "sm" | "md" | "lg" | "fullscreen";

	export interface ResponsiveDialogProps {
		description?: string;
		loading?: boolean;
		/** Runs on the submit button and on Enter; without it the dialog only closes */
		onsubmit?: () => void;
		open: boolean;
		/** Dialog size: sm, md, lg, or fullscreen. Default is md */
		size?: DialogSize;
		/** If true, submit button is disabled */
		submitDisabled?: boolean;
		/** Label for the submit button */
		submitLabel?: string;
		/** Button variant for submit button (e.g., "destructive") */
		submitVariant?: ButtonVariant;
		title: string;
	}

	const sizeClasses: Record<DialogSize, string> = {
		fullscreen: "!max-w-none !w-screen !h-screen !rounded-none",
		lg: "md:max-w-3xl lg:max-w-5xl xl:max-w-7xl",
		md: "sm:max-w-2xl",
		sm: "sm:max-w-md",
	};
</script>

<script lang="ts">
	import { Button, buttonVariants } from "@zedensix/ui/button";
	import * as Dialog from "@zedensix/ui/dialog";
	import * as Drawer from "@zedensix/ui/drawer";
	import type { Snippet } from "svelte";
	import { MediaQuery } from "svelte/reactivity";

	let {
		open = $bindable(false),
		loading = $bindable(false),
		title,
		description,
		size = "md",
		submitLabel = "Submit",
		submitVariant = "default",
		submitDisabled = false,
		onsubmit,
		children,
	}: ResponsiveDialogProps & { children: Snippet } = $props();

	const isDesktop = new MediaQuery("(min-width: 768px)");
</script>

{#snippet submitButton()}
	<Button
		disabled={submitDisabled}
		{loading}
		onclick={onsubmit}
		type="button"
		variant={submitVariant}
	>
		{submitLabel}
	</Button>
{/snippet}

{#snippet body()}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<fieldset
		class="flex min-w-0 flex-col gap-5"
		disabled={loading}
		onkeydown={(e) => {
			if (
				e.key === "Enter" &&
				e.target instanceof HTMLInputElement &&
				onsubmit &&
				!submitDisabled &&
				!loading
			) {
				e.preventDefault();
				onsubmit();
			}
		}}
	>
		<div class="-m-1 max-h-[60vh] overflow-y-auto p-1">
			{@render children()}
		</div>
		{#if isDesktop.current}
			{#if onsubmit}
				<Dialog.Footer>
					<Dialog.Close
						class={buttonVariants({ variant: "outline" })}
						disabled={loading}
						type="button"
					>
						Cancel
					</Dialog.Close>
					{@render submitButton()}
				</Dialog.Footer>
			{/if}
		{:else}
			<div class="flex flex-col gap-2">
				{#if onsubmit}{@render submitButton()}{/if}
				<Drawer.Close
					class={buttonVariants({ variant: "outline" })}
					disabled={loading}
					type="button"
				>
					{onsubmit ? "Cancel" : "Close"}
				</Drawer.Close>
			</div>
		{/if}
	</fieldset>
{/snippet}

{#if isDesktop.current}
	<Dialog.Root bind:open>
		<Dialog.Content class={sizeClasses[size]}>
			<Dialog.Header>
				<Dialog.Title>{title}</Dialog.Title>
				{#if description}
					<Dialog.Description>{description}</Dialog.Description>
				{/if}
			</Dialog.Header>
			{@render body()}
		</Dialog.Content>
	</Dialog.Root>
{:else}
	<Drawer.Root bind:open>
		<Drawer.Content class="z-50">
			<Drawer.Header>
				<Drawer.Title>{title}</Drawer.Title>
				{#if description}
					<Drawer.Description class="text-muted-foreground text-sm">
						{description}
					</Drawer.Description>
				{/if}
			</Drawer.Header>
			<div class="flex flex-col gap-2 p-4">
				{@render body()}
			</div>
		</Drawer.Content>
	</Drawer.Root>
{/if}
