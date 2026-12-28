<script lang="ts">
	import { Button } from "@zedensix/ui/button";

	import SettingRow from "#lib/components/settings/setting-row.svelte";
	import { enhanced } from "#lib/ui/enhance.js";
	import { enhanceToast } from "#lib/ui/toast.js";
</script>

<SettingRow
	hint="Reuse these settings to deploy another service later."
	label="Template"
>
	<form
		action="?/saveAsTemplate"
		method="POST"
		{@attach enhanced(
			enhanceToast({
				error: "Couldn't save the template.",
				loading: "Saving as a template",
				success: "Saved as a template.",
			}),
		)}
	>
		<Button class="shrink-0" type="submit" variant="outline">
			Save as template
		</Button>
	</form>
</SettingRow>
