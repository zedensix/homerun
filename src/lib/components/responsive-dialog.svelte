<script lang="ts" module>
	import type { ButtonVariant } from "@zedensix/ui/button";
	import type { HTMLFormAttributes } from "svelte/elements";

	export type DialogSize = "sm" | "md" | "lg" | "fullscreen";

	export interface ResponsiveDialogProps {
		contentClass?: string;
		description?: string;
		/** Form props - if provided, children are wrapped in a form */
		form?: {
			action?: HTMLFormAttributes["action"];
			method?: HTMLFormAttributes["method"];
			enctype?: HTMLFormAttributes["enctype"];
			onsubmit?: (e: SubmitEvent) => void;
		};
		loading?: boolean;
		/** Callback fired when the submit button is clicked (non-form mode) */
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
	import { cn } from "@zedensix/ui/utils";
	import type { Snippet } from "svelte";
	import { MediaQuery } from "svelte/reactivity";

	import { enhanced } from "#lib/ui/enhance.js";

	let {
		open = $bindable(false),
		loading = $bindable(false),
		title,
		description,
		size = "md",
		contentClass,
		submitLabel = "Submit",
		submitVariant = "default",
		submitDisabled = false,
		onsubmit,
		form,
		children,
		footer,
	}: ResponsiveDialogProps & {
		children: Snippet;
		/** Optional custom footer snippet. If provided, replaces default buttons. */
		footer?: Snippet;
	} = $props();

	const isDesktop = new MediaQuery("(min-width: 768px)");
</script>

{#snippet footerButtons()}
	{#if footer}
		{@render footer()}
	{:else if form || onsubmit}
		<Button
			disabled={submitDisabled}
			{loading}
			onclick={!form && onsubmit ? onsubmit : undefined}
			type={form ? "submit" : "button"}
			variant={submitVariant}
		>
			{submitLabel}
		</Button>
	{/if}
	{#if isDesktop.current}
		<Dialog.Close
			class={buttonVariants({ variant: "outline" })}
			disabled={loading}
			type="button"
		>
			{#if form || onsubmit}
				Cancel
			{:else}
				Close
			{/if}
		</Dialog.Close>
	{:else}
		<Drawer.Close
			class={buttonVariants({ variant: "outline" })}
			disabled={loading}
			type="button"
		>
			{#if form || onsubmit}
				Cancel
			{:else}
				Close
			{/if}
		</Drawer.Close>
	{/if}
{/snippet}

{#snippet formWrapper(content: Snippet)}
	{#if form}
		<form
			action={form.action}
			enctype={form.enctype}
			method={form.method ?? "POST"}
			onsubmit={form.onsubmit}
			{@attach enhanced()}
		>
			<fieldset class="flex min-w-0 flex-col gap-4" disabled={loading}>
				<div class="max-h-[40vh] overflow-y-auto md:max-h-[50vh]">
					{@render content()}
				</div>
				{@render footerButtons()}
			</fieldset>
		</form>
	{:else}
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<fieldset
			class="flex min-w-0 flex-col gap-4"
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
			<div class="max-h-[40vh] overflow-y-auto md:max-h-[50vh]">
				{@render content()}
			</div>
			{@render footerButtons()}
		</fieldset>
	{/if}
{/snippet}

{#if isDesktop.current}
	<Dialog.Root bind:open>
		<Dialog.Content
			class={cn("max-h-[70%] pb-16", sizeClasses[size], contentClass)}
		>
			<Dialog.Header>
				<Dialog.Title>{title}</Dialog.Title>
				{#if description}
					<Dialog.Description>{description}</Dialog.Description>
				{/if}
			</Dialog.Header>
			{@render formWrapper(children)}
		</Dialog.Content>
	</Dialog.Root>
{:else}
	<Drawer.Root bind:open>
		<Drawer.Content class="z-50">
			<Drawer.Header>
				<Drawer.Title class="text-lg">{title}</Drawer.Title>
				{#if description}
					<Drawer.Description class="text-muted-foreground text-sm">
						{description}
					</Drawer.Description>
				{/if}
			</Drawer.Header>
			<div class="flex flex-col gap-2 p-4">
				{@render formWrapper(children)}
			</div>
		</Drawer.Content>
	</Drawer.Root>
{/if}
