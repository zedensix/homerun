<script lang="ts">
	import { tick } from "svelte";

	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		/** The form action, e.g. `?/delete`. */
		action: string;
		confirmLabel: string;
		description: (name: string) => string;
		error: string;
		/** The hidden field carrying the row's id. */
		field: string;
		loading: (name: string) => string;
		onSuccess?: () => void | Promise<void>;
		success: string;
		title: (name: string) => string;
	}

	const {
		action,
		confirmLabel,
		description,
		error,
		field,
		loading,
		onSuccess,
		success,
		title,
	}: Props = $props();

	let form = $state<HTMLFormElement | null>(null);
	let id = $state("");
	let name = $state("");
	let open = $state(false);

	/** Opens the dialog for one row; confirming posts its id to the action. */
	export function ask(rowId: string, rowName: string) {
		id = rowId;
		name = rowName;
		open = true;
	}

	async function submit() {
		await tick();
		form?.requestSubmit();
	}
</script>

<form
	class="hidden"
	{action}
	method="POST"
	bind:this={form}
	{@attach enhanced(
		enhanceToast({ error, loading: loading(name), onSuccess, success }),
	)}
>
	<input name={field} type="hidden" value={id} />
</form>

<ConfirmDialog
	bind:open
	{confirmLabel}
	description={description(name)}
	onConfirm={submit}
	title={title(name)}
/>
