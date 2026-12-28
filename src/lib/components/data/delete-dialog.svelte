<script lang="ts">
	import type { Snippet } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		action?: string;
		/** Options shown in the dialog, above its buttons. */
		children?: Snippet;
		confirmLabel?: string;
		description: (name: string) => string;
		error: string;
		/** The form field carrying the row's id. */
		field: string;
		/** More hidden fields to submit with the id. */
		fields?: Record<string, string>;
		loading: string;
		success: string | ((data: Record<string, unknown> | undefined) => string);
		title: string;
	}

	const {
		action = "?/delete",
		children,
		confirmLabel = "Delete",
		description,
		error,
		field,
		fields = {},
		loading,
		success,
		title,
	}: Props = $props();

	let form = $state<HTMLFormElement | undefined>();
	let open = $state(false);
	let target = $state({ id: "", name: "" });

	/** Opens the dialog for one row; confirming submits its id. */
	export function ask(item: { id: string; name: string }): void {
		target = { id: item.id, name: item.name };
		open = true;
	}
</script>

<form
	bind:this={form}
	{action}
	class="hidden"
	method="POST"
	{@attach enhanced(enhanceToast({ error, loading, success }))}
>
	<input name={field} type="hidden" value={target.id} />
	{#each Object.entries(fields) as [name, value] (name)}
		<input {name} type="hidden" {value} />
	{/each}
</form>

<ConfirmDialog
	{children}
	{confirmLabel}
	description={description(target.name)}
	onConfirm={() => form?.requestSubmit()}
	{title}
	bind:open
/>
