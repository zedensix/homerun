<script lang="ts">
	import { tick } from "svelte";

	import type { IssueStatus } from "#lib/error-tracking/event.js";
	import { ISSUE_STATUS_DONE } from "#lib/error-tracking/state.js";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";

	interface Props {
		/** The issue being changed, null when none is. */
		movingId?: string | null;
	}

	let { movingId = $bindable(null) }: Props = $props();

	let form = $state<HTMLFormElement>();
	let status = $state<IssueStatus>("resolved");

	/** Marks an issue with a status, unless another one is still being changed. */
	export async function setStatus(id: string, next: IssueStatus) {
		if (movingId) {
			return;
		}
		movingId = id;
		status = next;
		await tick();
		form?.requestSubmit();
	}
</script>

<form
	bind:this={form}
	action="?/status"
	class="hidden"
	method="POST"
	{@attach enhanced(
		enhanceToast({
			error: "Couldn't update the issue.",
			loading: "Updating the issue",
			onSettled: () => {
				movingId = null;
			},
			success: () => `Issue ${ISSUE_STATUS_DONE[status]}.`,
		}),
	)}
>
	<input name="issueId" type="hidden" value={movingId ?? ""} />
	<input name="status" type="hidden" value={status} />
</form>
