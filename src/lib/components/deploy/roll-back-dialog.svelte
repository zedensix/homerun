<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { tick } from "svelte";

	import CheckBox from "#lib/components/check-box.svelte";
	import ConfirmDialog from "#lib/components/confirm-dialog.svelte";
	import { changeLine, shortImage } from "#lib/deploy/change.js";
	import type { RevisionView } from "#lib/services/revision.service.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		revision: Omit<RevisionView, "log"> | null;
		serviceId: string;
	}

	let { revision = $bindable(), serviceId }: Props = $props();

	let form = $state<HTMLFormElement>();
	let restoreConfig = $state(false);

	const serviceHref = $derived(
		resolve("/(protected)/services/[serviceId]", { serviceId }),
	);
	const what = $derived(
		revision
			? (revision.gitCommit?.slice(0, 7) ??
					(revision.imageRef ? shortImage(revision.imageRef) : ""))
			: "",
	);
</script>

<form
	class="hidden"
	action="{serviceHref}/environments/revisions/{revision?.id}?/deployRevision"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't roll back.",
			loading: "Rolling back",
			onSuccess: async () => {
				revision = null;
				await goto(serviceHref);
			},
			success: "Rolling back, the deploy is queued.",
		}),
	)}
	bind:this={form}
>
	<input name="restoreConfig" type="hidden" value={restoreConfig ? "on" : ""} />
</form>

<ConfirmDialog
	confirmLabel="Roll back"
	description={`Runs ${what} again exactly as it was built. Volumes keep what they hold now.`}
	destructive={false}
	onConfirm={() => void tick().then(() => form?.requestSubmit())}
	title={revision ? `Roll back to “${changeLine(revision)}”?` : "Roll back?"}
	bind:open={
		() => revision !== null,
		(open) => {
			if (!open) {
				setTimeout(() => {
					revision = null;
					restoreConfig = false;
				});
			}
		}
	}
>
	<CheckBox
		helperText={revision?.hasConfigSnapshot
			? "Its variables, limits, replicas, networking and volumes, instead of today's."
			: "This one was deployed before settings were recorded, so only its image comes back."}
		id="restoreConfig"
		label="Restore its settings too"
		name="restoreConfigToggle"
		bind:checked={restoreConfig}
	/>
</ConfirmDialog>
