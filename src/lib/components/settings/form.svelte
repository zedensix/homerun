<script lang="ts">
	import { Button } from "@zedensix/ui/button";
	import type { Snippet } from "svelte";
	import type { HTMLFormAttributes } from "svelte/elements";

	interface Props extends HTMLFormAttributes {
		/** Buttons beside the save one. */
		actions?: Snippet;
		children: Snippet;
		disabled?: boolean;
		id: string;
		ref?: HTMLFormElement;
		/** Frames each section on its own instead of the whole form. */
		split?: boolean;
		submitLabel?: string;
	}

	let {
		actions,
		children,
		disabled = false,
		id,
		ref = $bindable(),
		split = false,
		submitLabel = "Save changes",
		...rest
	}: Props = $props();
</script>

<form
	{...rest}
	bind:this={ref}
	class="flex min-w-0 flex-col gap-7 {split ? '' : 'section-card'}"
	{id}
	method="POST"
>
	{@render children()}
	<div class="flex flex-wrap items-center gap-2">
		<Button {disabled} form={id} type="submit">{submitLabel}</Button>
		{@render actions?.()}
	</div>
</form>
