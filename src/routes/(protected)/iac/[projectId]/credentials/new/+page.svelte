<script lang="ts">
	import { resolve } from "$app/paths";

	import IacApiKeyPanel from "#lib/components/iac/api-key-panel.svelte";

	const { data, form } = $props();
</script>

<IacApiKeyPanel
	backHref={resolve("/(protected)/iac/[projectId]/credentials", {
		projectId: data.project.id,
	})}
	createdKey={form?.apiKey ?? null}
	defaultName={data.project.name}
	tool={data.project.tool}
/>
