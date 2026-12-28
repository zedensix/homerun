<script lang="ts">
	import type { ErrorDismissal } from "#lib/server/errors/dismissal.js";

	import ClearErrorsForm from "./clear-errors-form.svelte";
	import DismissedErrorsBar from "./dismissed-errors-bar.svelte";
	import ErrorViews from "./error-views.svelte";

	interface Props {
		clearable: boolean;
		dismissal: ErrorDismissal;
		serviceId: string;
	}

	const { clearable, dismissal, serviceId }: Props = $props();
</script>

<div class="flex min-h-9 flex-wrap items-center gap-3" data-slot="toolbar">
	<DismissedErrorsBar {dismissal} {serviceId} />
	<div class="flex items-center gap-2 md:ml-auto">
		{#if clearable}<ClearErrorsForm />{/if}
		<ErrorViews {serviceId} />
	</div>
</div>
